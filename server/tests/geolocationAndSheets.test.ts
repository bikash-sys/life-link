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
  OFFICIAL_TEMPLATE_URL,
} from '../src/services/googleSheets.service.js';
import { signToken } from '../src/utils/jwt.util.js';

const UNIFIED_HEADER =
  'Category,Item Name,Generic Name,Strength,Form / Component,Blood Group,Quantity Available,Unit,Expiry Date,Batch Number,Last Updated,Status';
const TEST_HOSPITAL_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit';

describe('Geolocation Nearest-First Sorting & Unified 12-Column Google Sheets Integration', () => {
  beforeEach(async () => {
    await userService.resetStore();
    FacilityService.facilitiesStore.clear();
    InventoryService.bloodInventoryStore.clear();
    InventoryService.medicineInventoryStore.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Google Sheets URL validation (SSRF & Official Template protection)', () => {
    it('accepts valid copied docs.google.com/spreadsheets/d/<id> URLs and normalizes them', () => {
      const res = parseGoogleSheetUrl(`${TEST_HOSPITAL_SHEET_URL}?usp=sharing`);
      expect(res.sheetId).toBe('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms');
      expect(res.normalizedUrl).toBe(TEST_HOSPITAL_SHEET_URL);
    });

    it('blocks using the official LifeLink template URL as a hospital live inventory source', () => {
      expect(() => parseGoogleSheetUrl(OFFICIAL_TEMPLATE_URL)).toThrow(/official LifeLink template/i);
    });

    it('rejects non-HTTPS, localhost, metadata IPs, and non-Google-Sheets domains', () => {
      expect(() => parseGoogleSheetUrl('http://docs.google.com/spreadsheets/d/abc1234567890123')).toThrow();
      expect(() => parseGoogleSheetUrl('https://localhost:5001/spreadsheets/d/abc1234567890123')).toThrow();
      expect(() => parseGoogleSheetUrl('https://169.254.169.254/latest/meta-data')).toThrow();
      expect(() => parseGoogleSheetUrl('https://evil.com/spreadsheets/d/abc1234567890123')).toThrow();
    });
  });

  describe('Unified 12-Column CSV parser & GoogleSheetsService.previewSheet', () => {
    it('parses valid MEDICINE and BLOOD rows across all 12 columns, ignoring empty rows', async () => {
      const mockCsv = [
        UNIFIED_HEADER,
        'MEDICINE,Paracetamol,Acetaminophen,500mg,TABLET,,200,tablets,2027-06-30,MED-001,2026-04-01,In date',
        ',,,,,,,,,,,',
        'BLOOD,,,,WHOLE_BLOOD,O+,12,units,2027-12-31,BATCH-O-001,2026-04-01,In date',
        'blood,,,,PRBC,A+,8,units,2027-11-15,BATCH-A-002,2026-04-01,In date',
      ].join('\n');

      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        Promise.resolve(new Response(mockCsv, { status: 200, headers: { 'content-type': 'text/csv' } }))
      );

      const preview = await googleSheetsService.previewSheet(TEST_HOSPITAL_SHEET_URL);

      expect(preview.headers.length).toBe(12);
      expect(preview.summary.validMedicineRows).toBe(1);
      expect(preview.summary.totalMedicineUnits).toBe(200);
      expect(preview.medicineRows[0].medicineName).toBe('Paracetamol');
      expect(preview.medicineRows[0].dosageForm).toBe('TABLET');

      expect(preview.summary.validBloodRows).toBe(2);
      expect(preview.summary.totalBloodUnits).toBe(20);
      expect(preview.bloodRows[0].bloodGroup).toBe('O+');
      expect(['WB', 'WHOLE_BLOOD']).toContain(preview.bloodRows[0].componentCode);
      expect(preview.invalidRows.length).toBe(0);
    });

    it('supports all expanded medicine forms (INHALER, POWDER, IV_FLUID, GEL, TABLET, CAPSULE, SYRUP, INJECTION, etc.) and normalizes formatting', async () => {
      const mockCsv = [
        UNIFIED_HEADER,
        'MEDICINE,Salbutamol,Salbutamol,100mcg,INHALER,,30,inhalers,2027-06-30,M1,2026-12-01,In date',
        'MEDICINE,ORS,Oral Rehydration Salts,20.5g,powder,,100,sachets,2027-06-30,M2,2026-12-01,In date',
        'MEDICINE,Normal Saline,Sodium Chloride,0.9%,iv fluid,,50,bags,2027-06-30,M3,2026-12-01,In date',
        'MEDICINE,Diclofenac,Diclofenac,1%,  GEL  ,,25,tubes,2027-06-30,M4,2026-12-01,In date',
        'MEDICINE,Paracetamol,Acetaminophen,500mg,TABLET,,200,tablets,2027-06-30,M5,2026-12-01,In date',
        'MEDICINE,Amoxicillin,Amoxicillin,250mg,CAPSULE,,120,capsules,2027-06-30,M6,2026-12-01,In date',
        'MEDICINE,Azithromycin,Azithromycin,200mg/5ml,SYRUP,,40,bottles,2027-06-30,M7,2026-12-01,In date',
        'MEDICINE,Ceftriaxone,Ceftriaxone,1g,INJECTION,,60,vials,2027-06-30,M8,2026-12-01,In date',
      ].join('\n');

      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        Promise.resolve(new Response(mockCsv, { status: 200, headers: { 'content-type': 'text/csv' } }))
      );

      const preview = await googleSheetsService.previewSheet(TEST_HOSPITAL_SHEET_URL);
      expect(preview.invalidRows).toEqual([]);
      expect(preview.summary.validMedicineRows).toBe(8);
      expect(preview.medicineRows.map((m) => m.dosageForm)).toEqual([
        'INHALER',
        'POWDER',
        'IV_FLUID',
        'GEL',
        'TABLET',
        'CAPSULE',
        'SYRUP',
        'INJECTION',
      ]);
    });

    it('supports all standard blood components (WHOLE_BLOOD, PRBC, FFP, PLATELETS, CRYOPRECIPITATE, WBC) and maps to existing catalog', async () => {
      const mockCsv = [
        UNIFIED_HEADER,
        'BLOOD,,,,WHOLE_BLOOD,O+,5,units,2027-06-30,B1,2026-12-01,In date',
        'BLOOD,,,,PRBC,A+,6,units,2027-06-30,B2,2026-12-01,In date',
        'BLOOD,,,,FFP,AB+,4,units,2027-06-30,B3,2026-12-01,In date',
        'BLOOD,,,,PLATELETS,B+,3,units,2027-06-30,B4,2026-12-01,In date',
        'BLOOD,,,,CRYOPRECIPITATE,O-,2,units,2027-06-30,B5,2026-12-01,In date',
        'BLOOD,,,,WBC,A-,1,units,2027-06-30,B6,2026-12-01,In date',
      ].join('\n');

      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        Promise.resolve(new Response(mockCsv, { status: 200, headers: { 'content-type': 'text/csv' } }))
      );

      const preview = await googleSheetsService.previewSheet(TEST_HOSPITAL_SHEET_URL);
      expect(preview.invalidRows).toEqual([]);
      expect(preview.summary.validBloodRows).toBe(6);
      expect(preview.summary.totalBloodUnits).toBe(21);
    });

    it('excludes November 2026 expired blood stock and keeps December 18, 2026 stock eligible', async () => {
      const mockCsv = [
        UNIFIED_HEADER,
        'BLOOD,,,,PRBC,A+,8,units,2026-11-15,B-NOV15,2026-12-01,In date',
        'BLOOD,,,,PRBC,B-,4,units,2026-11-28,B-NOV28,2026-12-01,In date',
        'BLOOD,,,,PRBC,B+,10,units,2026-12-18,B-DEC18,2026-12-01,In date',
      ].join('\n');

      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        Promise.resolve(new Response(mockCsv, { status: 200, headers: { 'content-type': 'text/csv' } }))
      );

      const preview = await googleSheetsService.previewSheet(TEST_HOSPITAL_SHEET_URL);
      expect(preview.invalidRows).toEqual([]);
      expect(preview.summary.expiredRows).toBe(2);
      expect(preview.summary.validBloodRows).toBe(1);
      expect(preview.summary.totalBloodUnits).toBe(10);
      expect(preview.bloodRows[0].isExpired).toBe(true);
      expect(preview.bloodRows[1].isExpired).toBe(true);
      expect(preview.bloodRows[2].isExpired).toBe(false);
    });

    it('reads columns by header name even if columns are reordered', async () => {
      const reorderedCsv = [
        'Status,Batch Number,Expiry Date,Unit,Quantity Available,Blood Group,Form / Component,Strength,Generic Name,Item Name,Category,Last Updated',
        'In date,BATCH-R-1,2027-10-01,units,10,B+,PRBC,,,,BLOOD,2026-04-01',
      ].join('\n');

      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        Promise.resolve(new Response(reorderedCsv, { status: 200, headers: { 'content-type': 'text/csv' } }))
      );

      const preview = await googleSheetsService.previewSheet(TEST_HOSPITAL_SHEET_URL);
      expect(preview.summary.validBloodRows).toBe(1);
      expect(preview.bloodRows[0].bloodGroup).toBe('B+');
      expect(preview.bloodRows[0].unitsAvailable).toBe(10);
    });

    it('validates headers and rejects spreadsheets missing required 12 columns', async () => {
      const badHeaderCsv = 'Category,Item Name,Quantity Available\nMEDICINE,Paracetamol,10';
      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        Promise.resolve(new Response(badHeaderCsv, { status: 200, headers: { 'content-type': 'text/csv' } }))
      );

      await expect(googleSheetsService.previewSheet(TEST_HOSPITAL_SHEET_URL)).rejects.toThrow(
        /Missing required LifeLink Google Sheet columns/i
      );
    });

    it('rejects invalid categories, missing required fields, non-blank blood group on medicine, invalid quantities, and invalid dates', async () => {
      const mockCsv = [
        UNIFIED_HEADER,
        'FOOD,Apple,,,TABLET,,10,units,2027-06-30,B1,2026-04-01,In date',
        'MEDICINE,,Acetaminophen,500mg,TABLET,,10,tablets,2027-06-30,B2,2026-04-01,In date',
        'MEDICINE,Paracetamol,Acetaminophen,500mg,TABLET,O+,10,tablets,2027-06-30,B3,2026-04-01,In date',
        'BLOOD,,,,PRBC,,10,units,2027-06-30,B4,2026-04-01,In date',
        'BLOOD,,,,PRBC,O+,-5,units,2027-06-30,B5,2026-04-01,In date',
        'BLOOD,,,,PRBC,O+,5,units,2027-02-30,B6,2026-04-01,In date',
      ].join('\n');

      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        Promise.resolve(new Response(mockCsv, { status: 200, headers: { 'content-type': 'text/csv' } }))
      );

      const preview = await googleSheetsService.previewSheet(TEST_HOSPITAL_SHEET_URL);
      expect(preview.summary.validBloodRows).toBe(0);
      expect(preview.summary.validMedicineRows).toBe(0);
      expect(preview.invalidRows.length).toBe(6);
    });

    it('excludes expired rows even if Status says "In date", and flags Status="Expired" with future Expiry Date', async () => {
      const mockCsv = [
        UNIFIED_HEADER,
        // Past date but Status says "In date" -> must be marked EXPIRED and excluded
        'BLOOD,,,,PRBC,O+,14,units,2020-01-01,B-EXP-1,2026-04-01,In date',
        // Future date but Status says "Expired" -> must warn and exclude safely
        'MEDICINE,Paracetamol,Acetaminophen,500mg,TABLET,,50,tablets,2028-01-01,M-MIS-1,2026-04-01,Expired',
      ].join('\n');

      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        Promise.resolve(new Response(mockCsv, { status: 200, headers: { 'content-type': 'text/csv' } }))
      );

      const preview = await googleSheetsService.previewSheet(TEST_HOSPITAL_SHEET_URL);
      expect(preview.bloodRows[0].isExpired).toBe(true);
      expect(preview.medicineRows[0].isExpired).toBe(true);
      expect(preview.summary.validBloodRows).toBe(0);
      expect(preview.summary.validMedicineRows).toBe(0);
      expect(preview.summary.expiredRows).toBe(2);
      expect(preview.warnings.length).toBe(2);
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
    it('returns official LifeLink template URL and 12 required columns (no CSV download)', async () => {
      const res = await request(app).get('/api/sheets/template');
      expect(res.status).toBe(200);
      expect(res.body.data.officialTemplateUrl).toBe(OFFICIAL_TEMPLATE_URL);
      expect(res.body.data.requiredColumns).toHaveLength(12);
      expect(res.body.data.bloodCsv).toBeUndefined();
      expect(res.body.data.medicineCsv).toBeUndefined();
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
