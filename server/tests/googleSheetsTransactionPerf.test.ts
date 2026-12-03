import { describe, it, expect, vi, afterEach } from 'vitest';
import { GoogleSheetsService } from '../src/services/googleSheets.service.js';
import * as prismaModule from '../src/db/prisma.js';

const UNIFIED_HEADER =
  'Category,Item Name,Generic Name,Strength,Form / Component,Blood Group,Quantity Available,Unit,Expiry Date,Batch Number,Last Updated,Status';

describe('Google Sheets Sync Transaction Optimization, Batching & Retry', () => {
  const origStorage = process.env.STORAGE_DRIVER;

  afterEach(() => {
    vi.restoreAllMocks();
    process.env.STORAGE_DRIVER = origStorage;
  });

  function buildLargeCsv(countPerType: number): string {
    const lines = [UNIFIED_HEADER];
    for (let i = 1; i <= countPerType; i++) {
      lines.push(
        `BLOOD,,,,PRBC,O+,${i},units,2027-12-31,BLK-BLD-${i},2026-12-01,In date`
      );
      lines.push(
        `MEDICINE,Med-${i},Gen-${i},500mg,TABLET,,${i * 2},tablets,2027-12-31,BLK-MED-${i},2026-12-01,In date`
      );
    }
    return lines.join('\n');
  }

  it('pre-resolves catalogs outside $transaction and bulk-inserts 240 rows in chunked createMany calls', async () => {
    process.env.STORAGE_DRIVER = 'postgres';
    const service = new GoogleSheetsService();

    const csv = buildLargeCsv(120); // 120 blood + 120 medicine = 240 rows
    vi.spyOn(service, 'fetchSheetCsv').mockResolvedValue(csv);

    const txBloodCreateMany = vi.fn().mockResolvedValue({ count: 100 });
    const txMedCreateMany = vi.fn().mockResolvedValue({ count: 100 });
    const txFacilityUpdate = vi.fn().mockResolvedValue({});

    let seenTxOptions: any = null;
    let createdMedsList: Array<{ id: string; name: string; strength: string }> = [];
    const mockPrisma: any = {
      facility: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'fac-large-1',
          sheetUrl: 'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit',
          sheetMapping: null,
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      bloodComponent: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'comp-prbc', code: 'PRBC', name: 'Packed Red Blood Cells', defaultShelfLifeDays: 42, storageTempCelsius: '2-6C', createdAt: new Date() },
        ]),
        createMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      medicine: {
        findMany: vi.fn().mockImplementation(async () => createdMedsList),
        count: vi.fn().mockResolvedValue(0),
        createMany: vi.fn().mockImplementation(async ({ data }: any) => {
          createdMedsList = data.map((d: any, idx: number) => ({
            id: `med-id-${idx + 1}`,
            name: d.name,
            strength: d.strength,
          }));
          return { count: data.length };
        }),
      },
      $transaction: vi.fn(async (fn: any, opts: any) => {
        seenTxOptions = opts;
        const tx = {
          bloodInventory: {
            findMany: vi.fn().mockResolvedValue([]),
            createMany: txBloodCreateMany,
            update: vi.fn(),
          },
          medicineInventory: {
            findMany: vi.fn().mockResolvedValue([]),
            createMany: txMedCreateMany,
            update: vi.fn(),
          },
          facility: {
            update: txFacilityUpdate,
          },
        };
        return await fn(tx);
      }),
    };

    vi.spyOn(prismaModule, 'getPrismaClient').mockReturnValue(mockPrisma);

    const res = await service.syncFacilityFromSheet('fac-large-1');
    expect(res.synced).toBe(true);
    expect(seenTxOptions).toEqual({ maxWait: 10000, timeout: 30000 });
    // 120 rows chunked by 100 => 2 createMany calls for blood and 2 for medicine (NOT 240 single creates)
    expect(txBloodCreateMany).toHaveBeenCalledTimes(2);
    expect(txMedCreateMany).toHaveBeenCalledTimes(2);
    // Catalog pre-resolution happened outside $transaction
    expect(mockPrisma.medicine.createMany).toHaveBeenCalledTimes(1);
    expect(txFacilityUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ syncStatus: 'SUCCESS', isStale: false }),
      })
    );
  });

  it('retries automatically on transient P2028 expired transaction errors and succeeds', async () => {
    process.env.STORAGE_DRIVER = 'postgres';
    const service = new GoogleSheetsService();

    const csv = buildLargeCsv(2);
    vi.spyOn(service, 'fetchSheetCsv').mockResolvedValue(csv);

    let txAttempt = 0;
    const mockPrisma: any = {
      facility: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'fac-retry-1',
          sheetUrl: 'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit',
          sheetMapping: null,
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      bloodComponent: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'comp-prbc', code: 'PRBC', name: 'Packed Red Blood Cells', defaultShelfLifeDays: 42, storageTempCelsius: '2-6C', createdAt: new Date() },
        ]),
        createMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      medicine: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        createMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
      $transaction: vi.fn(async (fn: any) => {
        txAttempt++;
        if (txAttempt === 1) {
          const err: any = new Error('A query cannot be executed on an expired transaction.');
          err.code = 'P2028';
          throw err;
        }
        const tx = {
          bloodInventory: {
            findMany: vi.fn().mockResolvedValue([]),
            createMany: vi.fn().mockResolvedValue({ count: 2 }),
            update: vi.fn(),
          },
          medicineInventory: {
            findMany: vi.fn().mockResolvedValue([]),
            createMany: vi.fn().mockResolvedValue({ count: 2 }),
            update: vi.fn(),
          },
          facility: { update: vi.fn().mockResolvedValue({}) },
        };
        return await fn(tx);
      }),
    };

    vi.spyOn(prismaModule, 'getPrismaClient').mockReturnValue(mockPrisma);

    const res = await service.syncFacilityFromSheet('fac-retry-1');
    expect(res.synced).toBe(true);
    expect(txAttempt).toBe(2);
  });

  it('records FAILED & isStale=true without leaving partial inventory on non-transient transaction failure', async () => {
    process.env.STORAGE_DRIVER = 'postgres';
    const service = new GoogleSheetsService();

    const csv = buildLargeCsv(2);
    vi.spyOn(service, 'fetchSheetCsv').mockResolvedValue(csv);

    const facilityUpdate = vi.fn().mockResolvedValue({});
    const mockPrisma: any = {
      facility: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'fac-fail-1',
          sheetUrl: 'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit',
          sheetMapping: null,
        }),
        update: facilityUpdate,
      },
      bloodComponent: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'comp-prbc', code: 'PRBC', name: 'Packed Red Blood Cells', defaultShelfLifeDays: 42, storageTempCelsius: '2-6C', createdAt: new Date() },
        ]),
        createMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      medicine: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        createMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
      $transaction: vi.fn().mockRejectedValue(new Error('Simulated DB constraint failure')),
    };

    vi.spyOn(prismaModule, 'getPrismaClient').mockReturnValue(mockPrisma);

    const res = await service.syncFacilityFromSheet('fac-fail-1');
    expect(res.synced).toBe(false);
    expect(res.error).toContain('Simulated DB constraint failure');
    expect(facilityUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: 'fac-fail-1' },
        data: expect.objectContaining({
          syncStatus: 'FAILED',
          isStale: true,
        }),
      })
    );
  });
});
