import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { userService } from '../src/services/user.service.js';
import { FacilityService } from '../src/services/facility.service.js';
import { InventoryService } from '../src/services/inventory.service.js';
import { MatchingService } from '../src/services/matching.service.js';
import {
  parseGoogleSheetUrl,
  parseCsvText,
  googleSheetsService,
} from '../src/services/googleSheets.service.js';
import { signToken } from '../src/utils/jwt.util.js';

describe('Geolocation Nearest-First Sorting & Google Sheets Integration', () => {
  beforeEach(async () => {
    await userService.resetStore();
    FacilityService.facilitiesStore.clear();
    InventoryService.bloodInventoryStore.clear();
    InventoryService.medicineInventoryStore.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Google Sheets URL validation (SSRF protection)', () => {
    it('accepts valid docs.google.com/spreadsheets/d/<id> URLs and normalizes them', () => {
      const res = parseGoogleSheetUrl(
        'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit?usp=sharing'
      );
      expect(res.sheetId).toBe('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms');
      expect(res.normalizedUrl).toBe(
        'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit'
      );
    });

    it('rejects non-HTTPS, localhost, metadata IPs, and non-Google-Sheets domains', () => {
      expect(() => parseGoogleSheetUrl('http://docs.google.com/spreadsheets/d/abc1234567890')).toThrow();
      expect(() => parseGoogleSheetUrl('https://localhost:5001/spreadsheets/d/abc1234567890')).toThrow();
      expect(() => parseGoogleSheetUrl('https://169.254.169.254/latest/meta-data')).toThrow();
      expect(() => parseGoogleSheetUrl('https://evil.com/spreadsheets/d/abc1234567890')).toThrow();
    });
  });

  describe('CSV parser & GoogleSheetsService.previewSheet', () => {
    it('parses quoted CSV fields correctly', () => {
      const rows = parseCsvText('blood_group,component,available_units\r\n"O+",PRBC,12\r\n"A-",WHOLE_BLOOD,4');
      expect(rows).toEqual([
        ['blood_group', 'component', 'available_units'],
        ['O+', 'PRBC', '12'],
        ['A-', 'WHOLE_BLOOD', '4'],
      ]);
    });

    it('auto-detects standard template headers and parses blood inventory', async () => {
      const mockCsv = [
        'blood_group,component,available_units,expiry_date,batch_number',
        'O+,PRBC,15,2027-12-31,B-001',
        'INVALID_BG,PRBC,5,2027-12-31,B-002',
      ].join('\n');

      vi.spyOn(globalThis, 'fetch').mockImplementation((url: any) => {
        const csv = String(url).includes('Medicine') ? '' : mockCsv;
        return Promise.resolve(
          new Response(csv, { status: 200, headers: { 'content-type': 'text/csv' } })
        );
      });

      const preview = await googleSheetsService.previewSheet(
        'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit'
      );

      expect(preview.summary.validBloodRows).toBe(1);
      expect(preview.bloodRows[0].bloodGroup).toBe('O+');
      expect(preview.bloodRows[0].unitsAvailable).toBe(15);
      expect(preview.invalidRows.length).toBe(1);
    });

    it('supports manual column mapping for custom spreadsheet headers', async () => {
      const mockCsv = [
        'Type,Comp,StockQty,ExpDate',
        'A+,PRBC,9,2027-11-30',
      ].join('\n');

      vi.spyOn(globalThis, 'fetch').mockImplementation((url: any) => {
        const csv = String(url).includes('Medicine') ? '' : mockCsv;
        return Promise.resolve(
          new Response(csv, { status: 200, headers: { 'content-type': 'text/csv' } })
        );
      });

      const preview = await googleSheetsService.previewSheet(
        'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit',
        {
          blood: {
            bloodGroup: 'Type',
            component: 'Comp',
            unitsAvailable: 'StockQty',
            expiryDate: 'ExpDate',
          },
        }
      );

      expect(preview.summary.validBloodRows).toBe(1);
      expect(preview.bloodRows[0].bloodGroup).toBe('A+');
      expect(preview.bloodRows[0].unitsAvailable).toBe(9);
    });
  });

  describe('Nearest-first Haversine sorting in MatchingService', () => {
    it('sorts available hospitals nearest-first and places hospitals without coordinates last', async () => {
      const facService = new FacilityService();
      const invService = new InventoryService();
      const matcher = new MatchingService();
      const adminActor = { id: 'admin-1', role: 'ADMIN' } as any;

      const components = await invService.listBloodComponents();
      const prbc = components[0];

      // Far hospital (Pokhara ~145 km from Kathmandu)
      const farFac = await facService.createFacility(
        {
          name: 'Pokhara Medical Center',
          facilityType: 'HOSPITAL',
          address: 'Lakeside Rd',
          city: 'Pokhara',
          state: 'Gandaki',
          postalCode: '33700',
          latitude: 28.2096,
          longitude: 83.9856,
          contactPhone: '+977-61-000001',
          isVerified: true,
        },
        adminActor
      );

      // Near hospital (Kathmandu ~1 km from user)
      const nearFac = await facService.createFacility(
        {
          name: 'Kathmandu Central Hospital',
          facilityType: 'HOSPITAL',
          address: 'Kantipath',
          city: 'Kathmandu',
          state: 'Bagmati',
          postalCode: '44600',
          latitude: 27.7172,
          longitude: 85.324,
          contactPhone: '+977-1-000002',
          isVerified: true,
        },
        adminActor
      );

      // Hospital missing coordinates
      const noCoordFac = await facService.createFacility(
        {
          name: 'Unlocated Clinic',
          facilityType: 'HOSPITAL',
          address: 'Unknown',
          city: 'Lalitpur',
          state: 'Bagmati',
          postalCode: '44700',
          contactPhone: '+977-1-000003',
          isVerified: true,
        },
        adminActor
      );

      const futureExpiry = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
      const today = new Date().toISOString().slice(0, 10);

      await invService.createBloodBatch(
        {
          facilityId: farFac.id,
          componentId: prbc.id,
          bloodGroup: 'O+',
          batchNumber: 'FAR-1',
          totalUnits: 20,
          collectionDate: today,
          expiryDate: futureExpiry,
        },
        adminActor
      );

      await invService.createBloodBatch(
        {
          facilityId: nearFac.id,
          componentId: prbc.id,
          bloodGroup: 'O+',
          batchNumber: 'NEAR-1',
          totalUnits: 5,
          collectionDate: today,
          expiryDate: futureExpiry,
        },
        adminActor
      );

      await invService.createBloodBatch(
        {
          facilityId: noCoordFac.id,
          componentId: prbc.id,
          bloodGroup: 'O+',
          batchNumber: 'NOC-1',
          totalUnits: 50,
          collectionDate: today,
          expiryDate: futureExpiry,
        },
        adminActor
      );

      // User located in Kathmandu (27.7100, 85.3200)
      const res = await matcher.matchBloodInventory({
        bloodGroup: 'O+',
        componentId: prbc.id,
        quantity: 2,
        latitude: 27.71,
        longitude: 85.32,
        verifiedOnly: true,
      });

      expect(res.matches.length).toBe(3);
      expect(res.matches[0].facilityName).toBe('Kathmandu Central Hospital');
      expect(res.matches[0].distanceKm).not.toBeNull();
      expect(res.matches[1].facilityName).toBe('Pokhara Medical Center');
      expect(res.matches[1].distanceKm!).toBeGreaterThan(res.matches[0].distanceKm!);
      expect(res.matches[2].facilityName).toBe('Unlocated Clinic');
      expect(res.matches[2].distanceKm).toBeNull();
    });
  });

  describe('Sheets API endpoints & RBAC', () => {
    it('returns standard CSV templates from GET /api/sheets/template', async () => {
      const res = await request(app).get('/api/sheets/template');
      expect(res.status).toBe(200);
      expect(res.body.data.bloodCsv).toContain('blood_group,component,available_units');
      expect(res.body.data.medicineCsv).toContain('medicine_name,generic_name');
    });

    it('blocks normal USER from /api/sheets/my-facility and /api/admin/hospitals/:id/sync', async () => {
      const userToken = signToken({
        id: '00000000-0000-4000-8000-000000000010',
        email: 'user@example.com',
        role: 'USER',
        facilityId: null,
        hospitalName: null,
        approvalStatus: 'APPROVED',
      });

      const res1 = await request(app)
        .get('/api/sheets/my-facility')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res1.status).toBe(403);

      const res2 = await request(app)
        .post('/api/admin/hospitals/00000000-0000-4000-8000-000000000099/sync')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res2.status).toBe(403);
    });
  });
});
