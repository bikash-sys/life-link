import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { RequestService } from '../src/services/request.service.js';
import { FacilityService } from '../src/services/facility.service.js';
import { InventoryService } from '../src/services/inventory.service.js';
import { userService } from '../src/services/user.service.js';
import { signToken } from '../src/utils/jwt.util.js';

describe('Local and Nationwide Request Scope Visibility & Authorization', () => {
  const adminId = '00000000-0000-4000-8000-000000000001';
  let blrFacilityId: string;
  let delFacilityId: string;
  let mumFacilityId: string;
  let componentId: string;

  let blrUserToken: string;
  let otherUserToken: string;
  let blrHospitalToken: string;
  let delHospitalToken: string;
  let mumHospitalToken: string;
  let adminToken: string;

  beforeEach(async () => {
    await userService.resetStore();
    RequestService.requestsStore.clear();
    RequestService.statusHistoryStore.clear();
    RequestService.transactionsStore.clear();
    FacilityService.facilitiesStore.clear();
    InventoryService.bloodInventoryStore.clear();
    InventoryService.medicineInventoryStore.clear();

    const adminActor = { id: adminId, role: 'ADMIN' } as any;
    const facService = new FacilityService();
    const invService = new InventoryService();

    const blrFac = await facService.createFacility(
      {
        name: 'Bengaluru City Hospital',
        facilityType: 'HOSPITAL',
        address: 'MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        contactPhone: '+91-80-1111111',
        isVerified: true,
      },
      adminActor
    );
    blrFacilityId = blrFac.id;

    const delFac = await facService.createFacility(
      {
        name: 'Delhi Metro Hospital',
        facilityType: 'HOSPITAL',
        address: 'Connaught Place',
        city: 'Delhi',
        state: 'Delhi',
        contactPhone: '+91-11-2222222',
        isVerified: true,
      },
      adminActor
    );
    delFacilityId = delFac.id;

    const mumFac = await facService.createFacility(
      {
        name: 'Mumbai Central Hospital',
        facilityType: 'HOSPITAL',
        address: 'Marine Drive',
        city: 'Mumbai',
        state: 'Maharashtra',
        contactPhone: '+91-22-3333333',
        isVerified: true,
      },
      adminActor
    );
    mumFacilityId = mumFac.id;

    const comps = await invService.listBloodComponents();
    componentId = comps[0].id;

    // Register Bengaluru user and another user
    const blrReg = await request(app).post('/api/auth/register').send({
      email: 'blr.user@example.com',
      password: 'Password123!',
      fullName: 'Bengaluru Requester',
      phone: '+91-9800000001',
      city: '  bEnGaLuRu  ',
    });
    blrUserToken = blrReg.body.data.token;

    const otherReg = await request(app).post('/api/auth/register').send({
      email: 'other.user@example.com',
      password: 'Password123!',
      fullName: 'Other User',
      phone: '+91-9800000002',
      city: 'Delhi',
    });
    otherUserToken = otherReg.body.data.token;

    adminToken = signToken({
      id: adminId,
      email: 'admin@lifelink.org',
      role: 'ADMIN',
      facilityId: null,
      hospitalName: null,
      approvalStatus: 'APPROVED',
    });

    blrHospitalToken = signToken({
      id: '00000000-0000-4000-8000-000000000101',
      email: 'blr.hosp@example.com',
      role: 'HOSPITAL',
      facilityId: blrFacilityId,
      hospitalName: 'Bengaluru City Hospital',
      approvalStatus: 'APPROVED',
    });

    delHospitalToken = signToken({
      id: '00000000-0000-4000-8000-000000000102',
      email: 'del.hosp@example.com',
      role: 'HOSPITAL',
      facilityId: delFacilityId,
      hospitalName: 'Delhi Metro Hospital',
      approvalStatus: 'APPROVED',
    });

    mumHospitalToken = signToken({
      id: '00000000-0000-4000-8000-000000000103',
      email: 'mum.hosp@example.com',
      role: 'HOSPITAL',
      facilityId: mumFacilityId,
      hospitalName: 'Mumbai Central Hospital',
      approvalStatus: 'APPROVED',
    });
  });

  it('enforces all 8 LOCAL and NATIONWIDE visibility & authorization scenarios', async () => {
    // Create LOCAL request by Bengaluru user
    const localRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${blrUserToken}`)
      .send({
        requestType: 'BLOOD',
        facilityId: blrFacilityId,
        bloodGroup: 'O+',
        bloodComponentId: componentId,
        quantity: 2,
        requestScope: 'LOCAL',
        urgency: 'URGENT',
      });
    expect(localRes.status).toBe(201);
    expect(localRes.body.data.requestScope).toBe('LOCAL');
    expect(localRes.body.data.normalizedCity).toBe('bengaluru');
    const localId = localRes.body.data.id;

    // Create NATIONWIDE request by Bengaluru user
    const nationRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${blrUserToken}`)
      .send({
        requestType: 'BLOOD',
        facilityId: blrFacilityId,
        bloodGroup: 'A+',
        bloodComponentId: componentId,
        quantity: 3,
        requestScope: 'NATIONWIDE',
        urgency: 'CRITICAL',
      });
    expect(nationRes.status).toBe(201);
    expect(nationRes.body.data.requestScope).toBe('NATIONWIDE');
    const nationId = nationRes.body.data.id;

    // Seed O+ blood stock at Delhi hospital so it can approve requests
    const stockRes = await request(app)
      .post('/api/blood-inventory')
      .set('Authorization', `Bearer ${delHospitalToken}`)
      .send({
        facilityId: delFacilityId,
        bloodGroup: 'O+',
        componentId,
        batchNumber: 'DEL-OPOS-001',
        totalUnits: 5,
        collectionDate: '2026-01-01',
        expiryDate: '2099-12-31',
      });
    expect(stockRes.status).toBe(201);

    // Scenario 1 & 3: Bengaluru hospital sees BOTH Bengaluru LOCAL and NATIONWIDE
    const blrList = await request(app)
      .get('/api/requests?scope=facility')
      .set('Authorization', `Bearer ${blrHospitalToken}`);
    expect(blrList.status).toBe(200);
    const blrIds = blrList.body.data.map((r: any) => r.id);
    expect(blrIds).toContain(localId);
    expect(blrIds).toContain(nationId);

    // Scenario 2 & 3: Global Hospital Visibility — Delhi hospital sees both LOCAL and NATIONWIDE requests
    const delList = await request(app)
      .get('/api/requests?scope=facility')
      .set('Authorization', `Bearer ${delHospitalToken}`);
    expect(delList.status).toBe(200);
    const delIds = delList.body.data.map((r: any) => r.id);
    expect(delIds).toContain(localId);
    expect(delIds).toContain(nationId);

    // Scenario 4 & 5: Global Hospital Visibility — Mumbai hospital sees both LOCAL and NATIONWIDE requests
    const mumList = await request(app)
      .get('/api/requests?scope=facility')
      .set('Authorization', `Bearer ${mumHospitalToken}`);
    expect(mumList.status).toBe(200);
    const mumIds = mumList.body.data.map((r: any) => r.id);
    expect(mumIds).toContain(localId);
    expect(mumIds).toContain(nationId);

    // Scenario 6: Delhi hospital can inspect any request globally (200)
    const delDirect = await request(app)
      .get(`/api/requests/${localId}`)
      .set('Authorization', `Bearer ${delHospitalToken}`);
    expect(delDirect.status).toBe(200);
    expect(delDirect.body.data.requestScope).toBe('LOCAL');

    // Bengaluru hospital has no stock, so it cannot approve (409)
    const blrApproveNoStock = await request(app)
      .patch(`/api/requests/${localId}/approve`)
      .set('Authorization', `Bearer ${blrHospitalToken}`)
      .send({});
    expect(blrApproveNoStock.status).toBe(409);

    // Delhi hospital HAS stock and CAN approve & reserve NATIONWIDE request
    const delApproveNation = await request(app)
      .patch(`/api/requests/${nationId}/approve`)
      .set('Authorization', `Bearer ${delHospitalToken}`)
      .send({ notes: 'Approved by Delhi hospital' });
    expect(delApproveNation.status).toBe(200);
    expect(delApproveNation.body.data.status).toBe('APPROVED');
    expect(delApproveNation.body.data.facilityId).toBe(delFacilityId);

    // Scenario 7: Admin sees ALL requests from every city
    const adminList = await request(app)
      .get('/api/requests')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    const adminIds = adminList.body.data.map((r: any) => r.id);
    expect(adminIds).toContain(localId);
    expect(adminIds).toContain(nationId);

    // Scenario 8: Another normal user cannot access Bengaluru user's request
    const otherDirect = await request(app)
      .get(`/api/requests/${localId}`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(otherDirect.status).toBe(403);
  });

  it('requires a city when creating an explicit LOCAL request for a user without profile city', async () => {
    const noCityReg = await request(app).post('/api/auth/register').send({
      email: 'nocity@example.com',
      password: 'Password123!',
      fullName: 'No City User',
      phone: '+91-9800000009',
    });
    const noCityToken = noCityReg.body.data.token;

    const failRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${noCityToken}`)
      .send({
        requestType: 'BLOOD',
        facilityId: blrFacilityId,
        bloodGroup: 'O+',
        bloodComponentId: componentId,
        quantity: 1,
        requestScope: 'LOCAL',
        urgency: 'NORMAL',
      });
    expect(failRes.status).toBe(400);

    // NATIONWIDE request still succeeds without a city
    const nationRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${noCityToken}`)
      .send({
        requestType: 'BLOOD',
        facilityId: blrFacilityId,
        bloodGroup: 'O+',
        bloodComponentId: componentId,
        quantity: 1,
        requestScope: 'NATIONWIDE',
        urgency: 'NORMAL',
      });
    expect(nationRes.status).toBe(201);
  });
});
