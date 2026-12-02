import { getPrismaClient } from '../db/prisma.js';
import { BadRequestError } from '../errors/appError.js';
import { BloodGroup } from '../types/inventory.types.js';
import { InventoryService } from './inventory.service.js';

export interface SheetColumnMapping {
  bloodSheetName?: string;
  medicineSheetName?: string;
  blood?: {
    bloodGroup?: string;
    component?: string;
    unitsAvailable?: string;
    expiryDate?: string;
    storageLocation?: string;
    batchNumber?: string;
  };
  medicine?: {
    medicineName?: string;
    genericName?: string;
    strength?: string;
    dosageForm?: string;
    quantity?: string;
    expiryDate?: string;
    batchNumber?: string;
  };
}

export interface ParsedBloodRow {
  rowNumber: number;
  bloodGroup: BloodGroup;
  componentCode: string;
  componentId: string;
  unitsAvailable: number;
  expiryDate: string;
  storageLocation: string;
  batchNumber: string;
  isExpired: boolean;
}

export interface ParsedMedicineRow {
  rowNumber: number;
  medicineId: string;
  medicineName: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  quantity: number;
  expiryDate: string;
  batchNumber: string;
  isExpired: boolean;
}

export interface SheetInvalidRow {
  sheet: 'BLOOD' | 'MEDICINE';
  rowNumber: number;
  reason: string;
}

export interface SheetPreviewResult {
  sheetId: string;
  normalizedUrl: string;
  bloodHeaders: string[];
  medicineHeaders: string[];
  detectedBloodMapping: NonNullable<SheetColumnMapping['blood']>;
  detectedMedicineMapping: NonNullable<SheetColumnMapping['medicine']>;
  bloodRows: ParsedBloodRow[];
  medicineRows: ParsedMedicineRow[];
  invalidRows: SheetInvalidRow[];
  summary: {
    validBloodRows: number;
    totalBloodUnits: number;
    validMedicineRows: number;
    totalMedicineUnits: number;
    invalidRowCount: number;
  };
}

const VALID_BLOOD_GROUPS = new Set<BloodGroup>(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);

const bloodGroupToPrisma: Record<BloodGroup, any> = {
  'A+': 'A_POS',
  'A-': 'A_NEG',
  'B+': 'B_POS',
  'B-': 'B_NEG',
  'AB+': 'AB_POS',
  'AB-': 'AB_NEG',
  'O+': 'O_POS',
  'O-': 'O_NEG',
};

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB cap
const FETCH_TIMEOUT_MS = 8000;
const SEARCH_THROTTLE_MS = 60 * 1000; // 60s per-facility search throttle
const STALE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes stale threshold
const BACKGROUND_SYNC_INTERVAL_MS = 2 * 60 * 1000; // 2 minutes

const inFlightSyncs = new Set<string>();
const lastSearchRefreshMap = new Map<string, number>();

/**
 * Validates and extracts a Google Sheets ID strictly from docs.google.com URLs.
 * Prevents SSRF by rejecting non-HTTPS, non-Google hosts, IPs, and invalid IDs.
 */
export function parseGoogleSheetUrl(rawUrl: string): { sheetId: string; normalizedUrl: string } {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    throw new BadRequestError('Google Sheets link is required.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestError('Invalid Google Sheets URL format.');
  }

  if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'docs.google.com') {
    throw new BadRequestError('Only https://docs.google.com/spreadsheets/d/... links are permitted.');
  }

  const match = parsed.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]{15,120})(?:\/|$)/);
  if (!match) {
    throw new BadRequestError('Could not extract a valid Google Spreadsheet ID from the URL.');
  }

  const sheetId = match[1];
  return {
    sheetId,
    normalizedUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/edit`,
  };
}

/**
 * Validates that any redirect target remains strictly on Google domains.
 */
function isAllowedGoogleDomain(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host === 'docs.google.com' ||
      host.endsWith('.googleusercontent.com') ||
      host === 'googleusercontent.com'
    );
  } catch {
    return false;
  }
}

/**
 * Parses CSV text cleanly according to RFC-4180 without external dependencies.
 */
export function parseCsvText(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const text = csv.replace(/^\uFEFF/, ''); // strip UTF-8 BOM

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.length > 0));
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findHeaderByAliases(headers: string[], aliases: string[], explicit?: string): string | undefined {
  if (explicit && headers.includes(explicit)) return explicit;
  const normAliases = aliases.map(normalizeHeader);
  for (const h of headers) {
    if (normAliases.includes(normalizeHeader(h))) {
      return h;
    }
  }
  return undefined;
}

function normalizeDateString(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T00:00:00Z`);
    return Number.isNaN(d.getTime()) ? null : trimmed;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().split('T')[0];
}

function normalizeBloodGroup(raw: string): BloodGroup | null {
  const cleaned = (raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace('POSITIVE', '+')
    .replace('NEGATIVE', '-')
    .replace('POS', '+')
    .replace('NEG', '-');
  return VALID_BLOOD_GROUPS.has(cleaned as BloodGroup) ? (cleaned as BloodGroup) : null;
}

export class GoogleSheetsService {
  private inventoryService = new InventoryService();

  /**
   * Fetches a single tab from a public Google Sheet as CSV with strict SSRF, timeout, and size limits.
   */
  public async fetchSheetCsv(sheetId: string, sheetName?: string): Promise<string> {
    const base = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv`;
    let currentUrl = sheetName ? `${base}&sheet=${encodeURIComponent(sheetName)}` : base;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      let res: Response | null = null;
      for (let hops = 0; hops < 4; hops++) {
        if (!isAllowedGoogleDomain(currentUrl)) {
          throw new BadRequestError('Blocked redirect to non-Google domain.');
        }
        res = await fetch(currentUrl, {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: { Accept: 'text/csv,text/plain,*/*' },
        });

        if (res.status >= 300 && res.status < 400) {
          const location = res.headers.get('location');
          if (!location) break;
          const nextUrl = new URL(location, currentUrl).toString();
          if (nextUrl.includes('accounts.google.com')) {
            throw new BadRequestError(
              "Spreadsheet is private or requires sign-in. Set sharing to 'Anyone with the link: Viewer'."
            );
          }
          currentUrl = nextUrl;
          continue;
        }
        break;
      }

      if (!res) {
        throw new BadRequestError('Failed to connect to Google Sheets.');
      }
      if (res.status === 401 || res.status === 403) {
        throw new BadRequestError(
          "Spreadsheet is private or inaccessible. Please set sharing to 'Anyone with the link: Viewer'."
        );
      }
      if (res.status === 404) {
        throw new BadRequestError('Google Sheet not found or deleted.');
      }
      if (res.status === 429) {
        throw new BadRequestError('Google Sheets rate limit reached. Please retry shortly.');
      }
      if (!res.ok) {
        throw new BadRequestError(`Google Sheets returned HTTP ${res.status}.`);
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const text = await res.text();
      if (Buffer.byteLength(text, 'utf8') > MAX_RESPONSE_BYTES) {
        throw new BadRequestError('Google Sheet tab exceeds the 2MB maximum size limit.');
      }
      if (contentType.includes('text/html') && text.toLowerCase().includes('<html')) {
        throw new BadRequestError(
          "Spreadsheet returned an HTML page instead of CSV. Ensure sharing is 'Anyone with the link: Viewer'."
        );
      }

      return text;
    } catch (err: any) {
      if (err instanceof BadRequestError) throw err;
      if (err?.name === 'AbortError') {
        throw new BadRequestError('Google Sheets request timed out.');
      }
      throw new BadRequestError(err?.message || 'Unable to fetch Google Sheet.');
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Fetches, auto-maps (or applies manual mapping), and validates Blood & Medicine inventory from a Google Sheet.
   */
  public async previewSheet(
    sheetUrl: string,
    mapping?: SheetColumnMapping
  ): Promise<SheetPreviewResult> {
    const { sheetId, normalizedUrl } = parseGoogleSheetUrl(sheetUrl);

    const bloodTab = mapping?.bloodSheetName || 'Blood Inventory';
    const medTab = mapping?.medicineSheetName || 'Medicine Inventory';

    let bloodCsv = '';
    try {
      bloodCsv = await this.fetchSheetCsv(sheetId, bloodTab);
    } catch (err) {
      // Fallback to default first tab if named tab is absent and no explicit custom tab was set
      if (!mapping?.bloodSheetName) {
        bloodCsv = await this.fetchSheetCsv(sheetId);
      } else {
        throw err;
      }
    }

    let medicineCsv = '';
    try {
      medicineCsv = await this.fetchSheetCsv(sheetId, medTab);
    } catch {
      medicineCsv = '';
    }

    const [components, medCatalogResult] = await Promise.all([
      this.inventoryService.listBloodComponents(),
      this.inventoryService.listMedicines({ limit: 500 }),
    ]);
    const medicines = medCatalogResult.data;

    const bloodTable = parseCsvText(bloodCsv);
    const bloodHeaders = bloodTable[0] || [];
    const detectedBloodMapping = {
      bloodGroup: findHeaderByAliases(
        bloodHeaders,
        ['bloodgroup', 'blood_group', 'group', 'aborh', 'abo', 'bloodtype'],
        mapping?.blood?.bloodGroup
      ),
      component: findHeaderByAliases(
        bloodHeaders,
        ['component', 'bloodcomponent', 'componentcode', 'product', 'bloodproduct'],
        mapping?.blood?.component
      ),
      unitsAvailable: findHeaderByAliases(
        bloodHeaders,
        ['unitsavailable', 'availableunits', 'available', 'quantity', 'qty', 'units', 'stock'],
        mapping?.blood?.unitsAvailable
      ),
      expiryDate: findHeaderByAliases(
        bloodHeaders,
        ['expirydate', 'expiry', 'expdate', 'expiration', 'validuntil'],
        mapping?.blood?.expiryDate
      ),
      storageLocation: findHeaderByAliases(
        bloodHeaders,
        ['storagelocation', 'storage', 'location', 'vault', 'shelf'],
        mapping?.blood?.storageLocation
      ),
      batchNumber: findHeaderByAliases(
        bloodHeaders,
        ['batchnumber', 'batch', 'batchid', 'reference', 'ref'],
        mapping?.blood?.batchNumber
      ),
    };

    const bloodRows: ParsedBloodRow[] = [];
    const invalidRows: SheetInvalidRow[] = [];
    const todayIso = new Date().toISOString().split('T')[0];

    if (bloodTable.length > 1) {
      const idx = (col?: string) => (col ? bloodHeaders.indexOf(col) : -1);
      const bgIdx = idx(detectedBloodMapping.bloodGroup);
      const compIdx = idx(detectedBloodMapping.component);
      const qtyIdx = idx(detectedBloodMapping.unitsAvailable);
      const expIdx = idx(detectedBloodMapping.expiryDate);
      const locIdx = idx(detectedBloodMapping.storageLocation);
      const batchIdx = idx(detectedBloodMapping.batchNumber);

      for (let r = 1; r < bloodTable.length; r++) {
        const row = bloodTable[r];
        const rowNum = r + 1;

        const rawBg = bgIdx >= 0 ? row[bgIdx] || '' : '';
        const bg = normalizeBloodGroup(rawBg);
        if (!bg) {
          invalidRows.push({ sheet: 'BLOOD', rowNumber: rowNum, reason: `Invalid blood group '${rawBg}'` });
          continue;
        }

        const rawComp = compIdx >= 0 ? (row[compIdx] || '').trim() : '';
        const matchedComp = components.find(
          (c) =>
            c.code.toUpperCase() === rawComp.toUpperCase() ||
            c.name.toLowerCase() === rawComp.toLowerCase()
        );
        if (!matchedComp) {
          invalidRows.push({ sheet: 'BLOOD', rowNumber: rowNum, reason: `Unknown blood component '${rawComp}'` });
          continue;
        }

        const rawQty = qtyIdx >= 0 ? Number(row[qtyIdx]) : NaN;
        if (!Number.isInteger(rawQty) || rawQty < 0) {
          invalidRows.push({ sheet: 'BLOOD', rowNumber: rowNum, reason: `Invalid units '${row[qtyIdx] ?? ''}'` });
          continue;
        }

        const rawExp = expIdx >= 0 ? row[expIdx] || '' : '';
        const expDate = normalizeDateString(rawExp);
        if (!expDate) {
          invalidRows.push({ sheet: 'BLOOD', rowNumber: rowNum, reason: `Invalid expiry date '${rawExp}'` });
          continue;
        }

        const storageLocation = locIdx >= 0 && row[locIdx] ? row[locIdx] : 'Main Blood Bank';
        const batchNumber =
          batchIdx >= 0 && row[batchIdx]
            ? row[batchIdx]
            : `GS-BLD-${bg}-${matchedComp.code}-R${rowNum}`;

        bloodRows.push({
          rowNumber: rowNum,
          bloodGroup: bg,
          componentCode: matchedComp.code,
          componentId: matchedComp.id,
          unitsAvailable: rawQty,
          expiryDate: expDate,
          storageLocation,
          batchNumber,
          isExpired: expDate < todayIso,
        });
      }
    }

    const medicineTable = medicineCsv ? parseCsvText(medicineCsv) : [];
    const medicineHeaders = medicineTable[0] || [];
    const detectedMedicineMapping = {
      medicineName: findHeaderByAliases(
        medicineHeaders,
        ['medicinename', 'medicine', 'name', 'drugname', 'brand'],
        mapping?.medicine?.medicineName
      ),
      genericName: findHeaderByAliases(
        medicineHeaders,
        ['genericname', 'generic', 'salt', 'activeingredient'],
        mapping?.medicine?.genericName
      ),
      strength: findHeaderByAliases(
        medicineHeaders,
        ['strength', 'dosagestrength', 'dose', 'concentration'],
        mapping?.medicine?.strength
      ),
      dosageForm: findHeaderByAliases(
        medicineHeaders,
        ['dosageform', 'form', 'type'],
        mapping?.medicine?.dosageForm
      ),
      quantity: findHeaderByAliases(
        medicineHeaders,
        ['quantity', 'unitsavailable', 'available', 'qty', 'stock', 'units'],
        mapping?.medicine?.quantity
      ),
      expiryDate: findHeaderByAliases(
        medicineHeaders,
        ['expirydate', 'expiry', 'expdate', 'expiration'],
        mapping?.medicine?.expiryDate
      ),
      batchNumber: findHeaderByAliases(
        medicineHeaders,
        ['batchnumber', 'batch', 'reference', 'ref'],
        mapping?.medicine?.batchNumber
      ),
    };

    const medicineRows: ParsedMedicineRow[] = [];
    if (medicineTable.length > 1) {
      const idx = (col?: string) => (col ? medicineHeaders.indexOf(col) : -1);
      const nameIdx = idx(detectedMedicineMapping.medicineName);
      const genIdx = idx(detectedMedicineMapping.genericName);
      const strIdx = idx(detectedMedicineMapping.strength);
      const formIdx = idx(detectedMedicineMapping.dosageForm);
      const qtyIdx = idx(detectedMedicineMapping.quantity);
      const expIdx = idx(detectedMedicineMapping.expiryDate);
      const batchIdx = idx(detectedMedicineMapping.batchNumber);

      for (let r = 1; r < medicineTable.length; r++) {
        const row = medicineTable[r];
        const rowNum = r + 1;

        const rawName = nameIdx >= 0 ? (row[nameIdx] || '').trim() : '';
        const rawGen = genIdx >= 0 ? (row[genIdx] || '').trim() : '';
        const rawStr = strIdx >= 0 ? (row[strIdx] || '').trim() : '';

        const matchedMed = medicines.find((m) => {
          const nameMatch = rawName && m.name.toLowerCase() === rawName.toLowerCase();
          const genMatch = rawGen && m.genericName.toLowerCase() === rawGen.toLowerCase();
          const strMatch = !rawStr || m.strength.toLowerCase() === rawStr.toLowerCase();
          return (nameMatch || genMatch) && strMatch;
        });

        if (!matchedMed) {
          invalidRows.push({
            sheet: 'MEDICINE',
            rowNumber: rowNum,
            reason: `Medicine '${rawName || rawGen}' (${rawStr}) not found in LifeLink catalog`,
          });
          continue;
        }

        const rawQty = qtyIdx >= 0 ? Number(row[qtyIdx]) : NaN;
        if (!Number.isInteger(rawQty) || rawQty < 0) {
          invalidRows.push({
            sheet: 'MEDICINE',
            rowNumber: rowNum,
            reason: `Invalid quantity '${row[qtyIdx] ?? ''}'`,
          });
          continue;
        }

        const rawExp = expIdx >= 0 ? row[expIdx] || '' : '';
        const expDate = normalizeDateString(rawExp);
        if (!expDate) {
          invalidRows.push({
            sheet: 'MEDICINE',
            rowNumber: rowNum,
            reason: `Invalid expiry date '${rawExp}'`,
          });
          continue;
        }

        const batchNumber =
          batchIdx >= 0 && row[batchIdx]
            ? row[batchIdx]
            : `GS-MED-${matchedMed.name.replace(/\s+/g, '').slice(0, 8)}-R${rowNum}`;

        medicineRows.push({
          rowNumber: rowNum,
          medicineId: matchedMed.id,
          medicineName: matchedMed.name,
          genericName: matchedMed.genericName,
          strength: matchedMed.strength,
          dosageForm: (formIdx >= 0 && row[formIdx]) || matchedMed.dosageForm,
          quantity: rawQty,
          expiryDate: expDate,
          batchNumber,
          isExpired: expDate < todayIso,
        });
      }
    }

    return {
      sheetId,
      normalizedUrl,
      bloodHeaders,
      medicineHeaders,
      detectedBloodMapping,
      detectedMedicineMapping,
      bloodRows,
      medicineRows,
      invalidRows,
      summary: {
        validBloodRows: bloodRows.filter((b) => !b.isExpired).length,
        totalBloodUnits: bloodRows.filter((b) => !b.isExpired).reduce((s, b) => s + b.unitsAvailable, 0),
        validMedicineRows: medicineRows.filter((m) => !m.isExpired).length,
        totalMedicineUnits: medicineRows.filter((m) => !m.isExpired).reduce((s, m) => s + m.quantity, 0),
        invalidRowCount: invalidRows.length,
      },
    };
  }

  /**
   * Authoritatively syncs a facility's blood & medicine inventory from its linked Google Sheet.
   * Prevents overlapping syncs, preserves existing LifeLink reservations, and tracks sync status/errors/stale state.
   */
  public async syncFacilityFromSheet(
    facilityId: string,
    options?: { throttleForSearch?: boolean }
  ): Promise<{ synced: boolean; skipped?: boolean; error?: string; preview?: SheetPreviewResult }> {
    if (process.env.STORAGE_DRIVER !== 'postgres') {
      return { synced: false, skipped: true };
    }

    if (options?.throttleForSearch) {
      const lastRun = lastSearchRefreshMap.get(facilityId) || 0;
      if (Date.now() - lastRun < SEARCH_THROTTLE_MS) {
        return { synced: false, skipped: true };
      }
    }

    if (inFlightSyncs.has(facilityId)) {
      return { synced: false, skipped: true };
    }

    const prisma = getPrismaClient();
    const facility = await prisma.facility.findUnique({ where: { id: facilityId } });
    if (!facility || !facility.sheetUrl) {
      return { synced: false, skipped: true };
    }

    inFlightSyncs.add(facilityId);
    lastSearchRefreshMap.set(facilityId, Date.now());

    try {
      await prisma.facility.update({
        where: { id: facilityId },
        data: { syncStatus: 'SYNCING', lastSyncAt: new Date() },
      });

      const preview = await this.previewSheet(
        facility.sheetUrl,
        (facility.sheetMapping as SheetColumnMapping) || undefined
      );

      const todayDate = new Date(`${new Date().toISOString().split('T')[0]}T00:00:00Z`);

      await prisma.$transaction(async (tx) => {
        // Sync Blood Inventory batches
        const existingBlood = await tx.bloodInventory.findMany({ where: { facilityId } });
        const seenBloodBatches = new Set<string>();

        for (const row of preview.bloodRows) {
          seenBloodBatches.add(row.batchNumber);
          const match = existingBlood.find((b) => b.batchNumber === row.batchNumber);
          const reserved = match ? match.reservedUnits : 0;
          const totalUnits = Math.max(row.unitsAvailable, reserved);
          const expObj = new Date(`${row.expiryDate}T00:00:00Z`);
          const status = row.isExpired ? 'EXPIRED' : 'AVAILABLE';

          if (match) {
            await tx.bloodInventory.update({
              where: { id: match.id },
              data: {
                componentId: row.componentId,
                bloodGroup: bloodGroupToPrisma[row.bloodGroup],
                totalUnits,
                expiryDate: expObj,
                storageLocation: row.storageLocation,
                status,
              },
            });
          } else {
            await tx.bloodInventory.create({
              data: {
                facilityId,
                componentId: row.componentId,
                bloodGroup: bloodGroupToPrisma[row.bloodGroup],
                batchNumber: row.batchNumber,
                totalUnits,
                reservedUnits: 0,
                collectionDate: todayDate,
                expiryDate: expObj,
                storageLocation: row.storageLocation,
                status,
              },
            });
          }
        }

        // Zero out any sheet-imported blood batches removed from the sheet (preserving active reservedUnits)
        for (const existing of existingBlood) {
          if (!seenBloodBatches.has(existing.batchNumber)) {
            await tx.bloodInventory.update({
              where: { id: existing.id },
              data: { totalUnits: existing.reservedUnits },
            });
          }
        }

        // Sync Medicine Inventory batches
        const existingMeds = await tx.medicineInventory.findMany({ where: { facilityId } });
        const seenMedBatches = new Set<string>();

        for (const row of preview.medicineRows) {
          seenMedBatches.add(row.batchNumber);
          const match = existingMeds.find((m) => m.batchNumber === row.batchNumber);
          const reserved = match ? match.reservedUnits : 0;
          const totalUnits = Math.max(row.quantity, reserved);
          const expObj = new Date(`${row.expiryDate}T00:00:00Z`);
          const status = row.isExpired ? 'EXPIRED' : 'AVAILABLE';

          if (match) {
            await tx.medicineInventory.update({
              where: { id: match.id },
              data: {
                medicineId: row.medicineId,
                totalUnits,
                expiryDate: expObj,
                status,
              },
            });
          } else {
            await tx.medicineInventory.create({
              data: {
                facilityId,
                medicineId: row.medicineId,
                batchNumber: row.batchNumber,
                totalUnits,
                reservedUnits: 0,
                expiryDate: expObj,
                storageLocation: 'Hospital Pharmacy',
                status,
              },
            });
          }
        }

        for (const existing of existingMeds) {
          if (!seenMedBatches.has(existing.batchNumber)) {
            await tx.medicineInventory.update({
              where: { id: existing.id },
              data: { totalUnits: existing.reservedUnits },
            });
          }
        }

        await tx.facility.update({
          where: { id: facilityId },
          data: {
            syncStatus: 'SUCCESS',
            lastSyncAt: new Date(),
            lastSuccessfulSyncAt: new Date(),
            lastSyncError: null,
            isStale: false,
          },
        });
      });

      return { synced: true, preview };
    } catch (err: any) {
      const errorMsg = err?.message || 'Unknown Google Sheets sync failure';
      await prisma.facility.update({
        where: { id: facilityId },
        data: {
          syncStatus: 'FAILED',
          lastSyncAt: new Date(),
          lastSyncError: errorMsg,
          isStale: true,
        },
      });
      return { synced: false, error: errorMsg };
    } finally {
      inFlightSyncs.delete(facilityId);
    }
  }

  /**
   * Syncs all verified facilities that have a linked Google Sheet (used by background 2-min scheduler).
   */
  public async syncAllLinkedFacilities(): Promise<void> {
    if (process.env.STORAGE_DRIVER !== 'postgres') return;
    const prisma = getPrismaClient();
    const facilities = await prisma.facility.findMany({
      where: { sheetUrl: { not: null } },
      select: { id: true, lastSuccessfulSyncAt: true },
    });

    for (const f of facilities) {
      await this.syncFacilityFromSheet(f.id);
      if (
        f.lastSuccessfulSyncAt &&
        Date.now() - f.lastSuccessfulSyncAt.getTime() > STALE_THRESHOLD_MS
      ) {
        await prisma.facility.update({
          where: { id: f.id },
          data: { isStale: true },
        });
      }
    }
  }
}

export const googleSheetsService = new GoogleSheetsService();

let syncTimer: NodeJS.Timeout | null = null;

export function startBackgroundSheetSync(): void {
  if (process.env.NODE_ENV === 'test' || process.env.STORAGE_DRIVER !== 'postgres') {
    return;
  }
  if (syncTimer) return;
  syncTimer = setInterval(() => {
    void googleSheetsService.syncAllLinkedFacilities();
  }, BACKGROUND_SYNC_INTERVAL_MS);
  if (syncTimer.unref) syncTimer.unref();
}

export function stopBackgroundSheetSync(): void {
  if (syncTimer) {
    clearInterval(syncTimer);
    syncTimer = null;
  }
}
