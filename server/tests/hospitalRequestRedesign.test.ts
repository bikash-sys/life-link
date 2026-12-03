import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { FacilityService } from '../src/services/facility.service.js';
import { InventoryService } from '../src/services/inventory.service.js';
import { RequestService } from '../src/services/request.service.js';
import { userService } from '../src/services/user.service.js';
import { signToken } from '../src/utils/jwt.util.js';

describe('Hospital Request Management Redesign', () => {
  const adminId = '00000000-0000-4000-8000-000000000001';
  let hospAFacilityId: string;
  let hospBFacilityId: string;
  let componentId: string;
  let medicineId: string;

  let userToken: string;
  let hospAToken: string;
  let hospBToken: string;
  let adminToken: string;

  beforeEach(async () => {
    await userService.resetStore();
    RequestService.requestsStore.clear();
    RequestService.statusHistoryStore.clear();
    RequestService.transactionsStore.clear();
    FacilityService.facilitiesStore.clear();
    InventoryService.bloodInventoryStore.clear();
    InventoryService.medicineInventoryStore.clear();
    InventoryService.reservationsStore.clear();

    const adminActor = { id: adminId, role: 'ADMIN' } as any;
    const facService = new FacilityService();
    const invService = new InventoryService();

    const facA = await facService.createFacility(
      {
        name: 'Apollo Metro Hospital',
        facilityType: 'HOSPITAL',
        address: '100 Bannerghatta Rd',
        city: 'Bengaluru',
        state: 'Karnataka',
        contactPhone: '+91-80-1111111',
        isVerified: true,
      },
      adminActor
    );
    hospAFacilityId = facA.id;

    const facB = await facService.createFacility(
      {
        name: 'Fortis Care Hospital',
        facilityType: 'HOSPITAL',
        address: '200 Mulund West',
        city: 'Mumbai',
        state: 'Maharashtra',
        contactPhone: '+91-22-2222222',
        isVerified: true,
      },
      adminActor
    );
    hospBFacilityId = facB.id;

    const comps = await invService.listBloodComponents();
    componentId = comps[0].id;

    const med = await invService.createMedicine(
      {
        name: 'Dolo 650',
        genericName: 'Paracetamol',
        dosageForm: 'TABLET',
        strength: '650mg',
        category: 'ANALGESIC',
      },
      adminActor
    );
    medicineId = med.id;

    userToken = signToken({
      id: '00000000-0000-4000-8000-000000000301',
      email: 'patient@example.com',
      fullName: 'Ravi Kumar',
      city: 'Bengaluru',
      role: 'USER',
      facilityId: null,
      hospitalName: null,
      approvalStatus: 'APPROVED',
    });

    hospAToken = signToken({
      id: '00000000-0000-4000-8000-000000000302',
      email: 'hospa@example.com',
      role: 'HOSPITAL',
      facilityId: hospAFacilityId,
      hospitalName: 'Apollo Metro Hospital',
      approvalStatus: 'APPROVED',
    });

    hospBToken = signToken({
      id: '00000000-0000-4000-8000-000000000303',
      email: 'hospb@example.com',
      role: 'HOSPITAL',
      facilityId: hospBFacilityId,
      hospitalName: 'Fortis Care Hospital',
      approvalStatus: 'APPROVED',
    });

    adminToken = signToken({
      id: adminId,
      email: 'admin@lifelink.org',
      role: 'ADMIN',
      facilityId: null,
      hospitalName: null,
      approvalStatus: 'APPROVED',
    });
  });

  it('gives all approved hospitals global visibility with search & masks requesterEmail', async () => {
    const reqBlood = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        requestType: 'BLOOD',
        facilityId: hospAFacilityId,
        bloodGroup: 'A+',
        bloodComponentId: componentId,
        quantity: 2,
        requestScope: 'LOCAL',
        requesterCity: 'Bengaluru',
        urgency: 'CRITICAL',
      });
    expect(reqBlood.status).toBe(201);

    const reqMed = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        requestType: 'MEDICINE',
        facilityId: hospAFacilityId,
        medicineId,
        quantity: 10,
        requestScope: 'NATIONWIDE',
        urgency: 'NORMAL',
      });
    expect(reqMed.status).toBe(201);

    const hospBList = await request(app)
      .get('/api/requests?scope=all')
      .set('Authorization', `Bearer ${hospBToken}`);
    expect(hospBList.status).toBe(200);
    expect(hospBList.body.data).toHaveLength(2);
    expect(hospBList.body.data[0].requesterEmail).toBeUndefined();
    expect(hospBList.body.data[0].hospitalEligibility).toBeDefined();

    const searchRes = await request(app)
      .get('/api/requests?scope=all&search=Dolo')
      .set('Authorization', `Bearer ${hospBToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].id).toBe(reqMed.body.data.id);

    const adminList = await request(app)
      .get('/api/requests')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data[0].requesterEmail).toBe('patient@example.com');
  });

  it('enforces inventory-based eligibility, expiry exclusion, and blood compatibility', async () => {
    await request(app)
      .post('/api/blood-inventory')
      .set('Authorization', `Bearer ${hospAToken}`)
      .send({
        facilityId: hospAFacilityId,
        bloodGroup: 'A+',
        componentId,
        batchNumber: 'EXP-APOS-01',
        totalUnits: 10,
        collectionDate: '2020-01-01',
        expiryDate: '2021-01-01',
      });

    await request(app)
      .post('/api/blood-inventory')
      .set('Authorization', `Bearer ${hospAToken}`)
      .send({
        facilityId: hospAFacilityId,
        bloodGroup: 'B+',
        componentId,
        batchNumber: 'INC-BPOS-01',
        totalUnits: 10,
        collectionDate: '2026-01-01',
        expiryDate: '2099-12-31',
      });

    const compRes = await request(app)
      .post('/api/blood-inventory')
      .set('Authorization', `Bearer ${hospBToken}`)
      .send({
        facilityId: hospBFacilityId,
        bloodGroup: 'O-',
        componentId,
        batchNumber: 'COMP-ONEG-01',
        totalUnits: 5,
        collectionDate: '2026-01-01',
        expiryDate: '2099-12-31',
      });
    expect(compRes.status).toBe(201);

    const reqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        requestType: 'BLOOD',
        facilityId: hospAFacilityId,
        bloodGroup: 'A+',
        bloodComponentId: componentId,
        quantity: 3,
        urgency: 'URGENT',
      });
    const reqId = reqRes.body.data.id;

    const listA = await request(app)
      .get('/api/requests?scope=all')
      .set('Authorization', `Bearer ${hospAToken}`);
    expect(listA.body.data[0].hospitalEligibility.canApprove).toBe(false);
    expect(listA.body.data[0].hospitalEligibility.availableUnitsAtHospital).toBe(0);

    const approveA = await request(app)
      .patch(`/api/requests/${reqId}/approve`)
      .set('Authorization', `Bearer ${hospAToken}`)
      .send({});
    expect(approveA.status).toBe(409);

    const listB = await request(app)
      .get('/api/requests?scope=all')
      .set('Authorization', `Bearer ${hospBToken}`);
    expect(listB.body.data[0].hospitalEligibility.canApprove).toBe(true);
    expect(listB.body.data[0].hospitalEligibility.availableUnitsAtHospital).toBe(5);
  });

  it('handles atomic concurrent approval, ownership enforcement, fulfilment, and cancellation release', async () => {
    const batchARes = await request(app)
      .post('/api/medicine-inventory')
      .set('Authorization', `Bearer ${hospAToken}`)
      .send({
        facilityId: hospAFacilityId,
        medicineId,
        batchNumber: 'MED-A-01',
        totalUnits: 10,
        manufactureDate: '2026-01-01',
        expiryDate: '2099-12-31',
      });
    expect(batchARes.status).toBe(201);
    const batchAId = batchARes.body.data.id;

    const batchBRes = await request(app)
      .post('/api/medicine-inventory')
      .set('Authorization', `Bearer ${hospBToken}`)
      .send({
        facilityId: hospBFacilityId,
        medicineId,
        batchNumber: 'MED-B-01',
        totalUnits: 10,
        manufactureDate: '2026-01-01',
        expiryDate: '2099-12-31',
      });
    expect(batchBRes.status).toBe(201);

    const reqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        requestType: 'MEDICINE',
        facilityId: hospAFacilityId,
        medicineId,
        quantity: 4,
        urgency: 'NORMAL',
      });
    const reqId = reqRes.body.data.id;

    const [resA, resB] = await Promise.all([
      request(app).patch(`/api/requests/${reqId}/approve`).set('Authorization', `Bearer ${hospAToken}`).send({}),
      request(app).patch(`/api/requests/${reqId}/approve`).set('Authorization', `Bearer ${hospBToken}`).send({}),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([200, 409]);

    const winnerIsA = resA.status === 200;
    const winnerToken = winnerIsA ? hospAToken : hospBToken;
    const loserToken = winnerIsA ? hospBToken : hospAToken;
    const winnerFacilityId = winnerIsA ? hospAFacilityId : hospBFacilityId;

    const loserList = await request(app)
      .get('/api/requests?scope=all')
      .set('Authorization', `Bearer ${loserToken}`);
    expect(loserList.body.data[0].hospitalEligibility.acceptedByOtherHospital).toBe(true);
    expect(loserList.body.data[0].facilityId).toBe(winnerFacilityId);

    const loserFulfil = await request(app)
      .patch(`/api/requests/${reqId}/fulfil`)
      .set('Authorization', `Bearer ${loserToken}`)
      .send({ batchId: batchAId, quantity: 4 });
    expect(loserFulfil.status).toBe(403);

    const cancelRes = await request(app)
      .patch(`/api/requests/${reqId}/cancel`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ notes: 'Dispatch rescheduled' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');

    const winnerInv = await request(app)
      .get(`/api/medicine-inventory?facilityId=${winnerFacilityId}`)
      .set('Authorization', `Bearer ${winnerToken}`);
    expect(winnerInv.body.data[0].reservedUnits).toBe(0);
    expect(winnerInv.body.data[0].availableUnits).toBe(10);
  });

  it('keeps request PENDING when one hospital declines and allows accepting hospital to fulfil reserved batch', async () => {
    const batchBRes = await request(app)
      .post('/api/medicine-inventory')
      .set('Authorization', `Bearer ${hospBToken}`)
      .send({
        facilityId: hospBFacilityId,
        medicineId,
        batchNumber: 'MED-B-EXACT',
        totalUnits: 5,
        manufactureDate: '2026-01-01',
        expiryDate: '2099-12-31',
      });
    expect(batchBRes.status).toBe(201);
    const batchBId = batchBRes.body.data.id;

    const reqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        requestType: 'MEDICINE',
        facilityId: hospAFacilityId,
        medicineId,
        quantity: 5,
        urgency: 'URGENT',
      });
    const reqId = reqRes.body.data.id;

    const declineRes = await request(app)
      .patch(`/api/requests/${reqId}/reject`)
      .set('Authorization', `Bearer ${hospAToken}`)
      .send({ reason: 'Out of stock at Apollo' });
    expect(declineRes.status).toBe(200);
    expect(declineRes.body.data.status).toBe('PENDING');

    const approveRes = await request(app)
      .patch(`/api/requests/${reqId}/approve`)
      .set('Authorization', `Bearer ${hospBToken}`)
      .send({});
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('APPROVED');
    expect(approveRes.body.data.facilityId).toBe(hospBFacilityId);

    const fulfilRes = await request(app)
      .patch(`/api/requests/${reqId}/fulfil`)
      .set('Authorization', `Bearer ${hospBToken}`)
      .send({ batchId: batchBId, quantity: 5 });
    expect(fulfilRes.status).toBe(200);
    expect(fulfilRes.body.data.status).toBe('FULFILLED');

    const invB = await request(app)
      .get(`/api/medicine-inventory?facilityId=${hospBFacilityId}`)
      .set('Authorization', `Bearer ${hospBToken}`);
    expect(invB.body.data[0].totalUnits).toBe(0);
    expect(invB.body.data[0].reservedUnits).toBe(0);
  });
});
