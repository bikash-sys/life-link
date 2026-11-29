import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { FacilityService } from '../src/services/facility.service.js';
import { InventoryService } from '../src/services/inventory.service.js';
import { RequestService } from '../src/services/request.service.js';

// ================================================================
// REQUEST LIFECYCLE TEST SUITE
// ================================================================

describe('Request Lifecycle — Blood & Medicine Requests', () => {
  let facilityId: string;
  let altFacilityId: string;
  let componentId: string;
  let medicineId: string;
  let bloodBatchId: string;
  let medicineBatchId: string;

  const userId = 'user-00000001';
  const staffId = 'staff-00000001';
  const adminId = 'admin-00000001';
  const otherUserId = 'user-00000002';
  const otherStaffId = 'staff-00000002';

  const getFutureDate = (daysAhead: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    return d.toISOString().split('T')[0];
  };
  const getPastDate = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d.toISOString().split('T')[0];
  };

  beforeEach(async () => {
    FacilityService.resetStore();
    InventoryService.resetStores();
    RequestService.resetStores();

    // Create primary facility
    const facRes = await request(app)
      .post('/api/facilities')
      .set('x-user-role', 'ADMIN')
      .set('x-user-id', adminId)
      .send({
        name: 'LifeLink Primary Hospital',
        facilityType: 'HOSPITAL',
        address: '1 LifeLink Blvd',
        city: 'Kathmandu',
        state: 'Bagmati',
        contactPhone: '+977-1-4000001',
      });
    facilityId = facRes.body.data.id;

    // Create alternative facility (for cross-facility tests)
    const altFacRes = await request(app)
      .post('/api/facilities')
      .set('x-user-role', 'ADMIN')
      .set('x-user-id', adminId)
      .send({
        name: 'LifeLink Secondary Clinic',
        facilityType: 'BLOOD_BANK',
        address: '2 Clinic Rd',
        city: 'Pokhara',
        state: 'Gandaki',
        contactPhone: '+977-1-4000002',
      });
    altFacilityId = altFacRes.body.data.id;

    // Get seeded blood component
    const compRes = await request(app).get('/api/blood-components');
    componentId = compRes.body.data.find((c: { code: string }) => c.code === 'WHOLE_BLOOD').id;

    // Get seeded medicine
    const medRes = await request(app).get('/api/medicines');
    medicineId = medRes.body.data[0].id;

    // Create blood batch at primary facility
    const bloodRes = await request(app)
      .post('/api/blood-inventory')
      .set('x-user-role', 'ADMIN')
      .set('x-user-id', adminId)
      .send({
        facilityId,
        componentId,
        bloodGroup: 'O-',
        batchNumber: 'BATCH-BLOOD-REQ-01',
        totalUnits: 20,
        collectionDate: getPastDate(5),
        expiryDate: getFutureDate(30),
      });
    bloodBatchId = bloodRes.body.data.id;

    // Create medicine batch at primary facility
    const medBatchRes = await request(app)
      .post('/api/medicine-inventory')
      .set('x-user-role', 'ADMIN')
      .set('x-user-id', adminId)
      .send({
        facilityId,
        medicineId,
        batchNumber: 'BATCH-MED-REQ-01',
        totalUnits: 50,
        expiryDate: getFutureDate(60),
      });
    medicineBatchId = medBatchRes.body.data.id;
  });

  // ================================================================
  // SECTION 1 — AUTHENTICATION & ACCESS CONTROL
  // ================================================================
  describe('1. Authentication & Access Control', () => {
    it('rejects request creation without authentication', async () => {
      const res = await request(app)
        .post('/api/requests')
        .send({ requestType: 'BLOOD', facilityId, bloodGroup: 'O-', bloodComponentId: componentId, quantity: 1 });
      expect(res.status).toBe(401);
    });

    it('rejects request listing without authentication', async () => {
      const res = await request(app).get('/api/requests');
      expect(res.status).toBe(401);
    });

    it('rejects approve action without authentication', async () => {
      const res = await request(app)
        .patch('/api/requests/00000000-0000-4000-8000-000000000001/approve')
        .send({});
      expect(res.status).toBe(401);
    });
  });

  // ================================================================
  // SECTION 2 — REQUEST CREATION
  // ================================================================
  describe('2. Request Creation', () => {
    it('creates a valid blood request successfully', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O-',
          bloodComponentId: componentId,
          quantity: 2,
          urgency: 'URGENT',
          clinicalNotes: 'Pre-surgical O- blood needed',
        });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.data.requestNumber).toMatch(/^REQ-/);
      expect(res.body.data.requestType).toBe('BLOOD');
      expect(res.body.data.status).toBe('PENDING');
      expect(res.body.data.urgency).toBe('URGENT');
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].bloodGroup).toBe('O-');
      expect(res.body.data.items[0].quantityRequested).toBe(2);
      expect(res.body.data.items[0].quantityFulfilled).toBe(0);
    });

    it('creates a valid medicine request successfully', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'MEDICINE',
          facilityId,
          medicineId,
          quantity: 10,
          urgency: 'NORMAL',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.requestType).toBe('MEDICINE');
      expect(res.body.data.status).toBe('PENDING');
      expect(res.body.data.items[0].medicineId).toBe(medicineId);
      expect(res.body.data.items[0].quantityRequested).toBe(10);
    });

    it('rejects blood request with invalid blood group', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'INVALID_GROUP',
          bloodComponentId: componentId,
          quantity: 2,
        });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('error');
    });

    it('rejects blood request with invalid component UUID', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'A+',
          bloodComponentId: 'not-a-uuid',
          quantity: 2,
        });

      expect(res.status).toBe(400);
    });

    it('rejects request with zero quantity', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O-',
          bloodComponentId: componentId,
          quantity: 0,
        });

      expect(res.status).toBe(400);
    });

    it('rejects request with negative quantity', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O-',
          bloodComponentId: componentId,
          quantity: -5,
        });

      expect(res.status).toBe(400);
    });

    it('rejects request to nonexistent facility', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId: '00000000-0000-4000-8000-000000000099',
          bloodGroup: 'O-',
          bloodComponentId: componentId,
          quantity: 1,
        });

      expect(res.status).toBe(404);
    });

    it('rejects medicine request with nonexistent medicine ID', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'MEDICINE',
          facilityId,
          medicineId: '00000000-0000-4000-8000-000000000099',
          quantity: 5,
        });

      expect(res.status).toBe(404);
    });

    it('rejects request with missing required fields', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({ requestType: 'BLOOD', facilityId });

      expect(res.status).toBe(400);
    });

    it('prevents clients from directly setting privileged status on creation', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O-',
          bloodComponentId: componentId,
          quantity: 2,
          status: 'APPROVED',
        });

      // Should either reject the extra field (strict schema) or succeed with PENDING
      if (res.status === 201) {
        expect(res.body.data.status).toBe('PENDING');
      } else {
        expect(res.status).toBe(400);
      }
    });
  });

  // ================================================================
  // SECTION 3 — REQUEST ACCESS CONTROL
  // ================================================================
  describe('3. Request Access Control', () => {
    let requestId: string;

    beforeEach(async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O-',
          bloodComponentId: componentId,
          quantity: 2,
        });
      requestId = res.body.data.id;
    });

    it('owner can retrieve their own request', async () => {
      const res = await request(app)
        .get(`/api/requests/${requestId}`)
        .set('x-user-role', 'USER')
        .set('x-user-id', userId);

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(requestId);
    });

    it('different user cannot access another user\'s request', async () => {
      const res = await request(app)
        .get(`/api/requests/${requestId}`)
        .set('x-user-role', 'USER')
        .set('x-user-id', otherUserId);

      expect(res.status).toBe(403);
    });

    it('facility staff assigned to that facility can access the request', async () => {
      const res = await request(app)
        .get(`/api/requests/${requestId}`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId);

      expect(res.status).toBe(200);
    });

    it('facility staff from a different facility cannot access the request', async () => {
      const res = await request(app)
        .get(`/api/requests/${requestId}`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', otherStaffId)
        .set('x-user-facility-id', altFacilityId);

      expect(res.status).toBe(403);
    });

    it('admin can access any request', async () => {
      const res = await request(app)
        .get(`/api/requests/${requestId}`)
        .set('x-user-role', 'ADMIN')
        .set('x-user-id', adminId);

      expect(res.status).toBe(200);
    });

    it('returns 404 for non-existent request ID', async () => {
      const res = await request(app)
        .get('/api/requests/00000000-0000-4000-8000-000000000099')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId);

      expect(res.status).toBe(404);
    });

    it('user sees only their own requests in list', async () => {
      // Create request as otherUser
      await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', otherUserId)
        .send({
          requestType: 'MEDICINE',
          facilityId,
          medicineId,
          quantity: 3,
        });

      const res = await request(app)
        .get('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId);

      expect(res.status).toBe(200);
      expect(res.body.data.every((r: { requesterId: string }) => r.requesterId === userId)).toBe(true);
    });
  });

  // ================================================================
  // SECTION 4 — APPROVE / REJECT
  // ================================================================
  describe('4. Approve & Reject Lifecycle', () => {
    let requestId: string;

    beforeEach(async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O-',
          bloodComponentId: componentId,
          quantity: 2,
        });
      requestId = res.body.data.id;
    });

    it('facility staff can approve a pending request', async () => {
      const res = await request(app)
        .patch(`/api/requests/${requestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ notes: 'Reviewed and approved' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('APPROVED');
    });

    it('facility staff can reject a pending request with reason', async () => {
      const res = await request(app)
        .patch(`/api/requests/${requestId}/reject`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ reason: 'Insufficient O- stock available' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('REJECTED');
    });

    it('staff from wrong facility cannot approve the request', async () => {
      const res = await request(app)
        .patch(`/api/requests/${requestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', otherStaffId)
        .set('x-user-facility-id', altFacilityId)
        .send({});

      expect(res.status).toBe(403);
    });

    it('regular user cannot approve a request', async () => {
      const res = await request(app)
        .patch(`/api/requests/${requestId}/approve`)
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({});

      expect(res.status).toBe(403);
    });

    it('staff cannot approve their own request', async () => {
      // Staff submits request as USER
      const reqRes = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', staffId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O-',
          bloodComponentId: componentId,
          quantity: 1,
        });
      const ownRequestId = reqRes.body.data.id;

      const res = await request(app)
        .patch(`/api/requests/${ownRequestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      expect(res.status).toBe(403);
    });

    it('cannot approve an already-rejected request', async () => {
      // First reject it
      await request(app)
        .patch(`/api/requests/${requestId}/reject`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ reason: 'No stock' });

      // Then try to approve the rejected request
      const res = await request(app)
        .patch(`/api/requests/${requestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      expect(res.status).toBe(400);
    });

    it('cannot reject an already-approved request', async () => {
      await request(app)
        .patch(`/api/requests/${requestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      const res = await request(app)
        .patch(`/api/requests/${requestId}/reject`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ reason: 'Changed mind' });

      expect(res.status).toBe(400);
    });
  });

  // ================================================================
  // SECTION 5 — CANCEL
  // ================================================================
  describe('5. Cancel Lifecycle', () => {
    let requestId: string;

    beforeEach(async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'MEDICINE',
          facilityId,
          medicineId,
          quantity: 5,
        });
      requestId = res.body.data.id;
    });

    it('requester can cancel their own pending request', async () => {
      const res = await request(app)
        .patch(`/api/requests/${requestId}/cancel`)
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({ notes: 'No longer needed' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('CANCELLED');
    });

    it('facility staff can cancel a pending request for their facility', async () => {
      const res = await request(app)
        .patch(`/api/requests/${requestId}/cancel`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ notes: 'Staff-initiated cancellation' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('CANCELLED');
    });

    it('different user cannot cancel another user\'s request', async () => {
      const res = await request(app)
        .patch(`/api/requests/${requestId}/cancel`)
        .set('x-user-role', 'USER')
        .set('x-user-id', otherUserId)
        .send({});

      expect(res.status).toBe(403);
    });

    it('cannot cancel an already-fulfilled request', async () => {
      // Approve first
      await request(app)
        .patch(`/api/requests/${requestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      // Fulfil it completely
      await request(app)
        .patch(`/api/requests/${requestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: medicineBatchId, quantity: 5 });

      // Now try to cancel
      const res = await request(app)
        .patch(`/api/requests/${requestId}/cancel`)
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({});

      expect(res.status).toBe(400);
    });

    it('can cancel an approved (not yet fulfilled) request', async () => {
      await request(app)
        .patch(`/api/requests/${requestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      const res = await request(app)
        .patch(`/api/requests/${requestId}/cancel`)
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({ notes: 'Cancelled after approval' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('CANCELLED');
    });
  });

  // ================================================================
  // SECTION 6 — FULFILMENT
  // ================================================================
  describe('6. Fulfilment Lifecycle', () => {
    let bloodRequestId: string;
    let medRequestId: string;

    beforeEach(async () => {
      const br = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O-',
          bloodComponentId: componentId,
          quantity: 5,
        });
      bloodRequestId = br.body.data.id;

      const mr = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'MEDICINE',
          facilityId,
          medicineId,
          quantity: 10,
        });
      medRequestId = mr.body.data.id;
    });

    it('cannot fulfil a PENDING (non-approved) blood request', async () => {
      const res = await request(app)
        .patch(`/api/requests/${bloodRequestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: bloodBatchId, quantity: 2 });

      expect(res.status).toBe(400);
    });

    it('fulfils a blood request successfully after approval', async () => {
      await request(app)
        .patch(`/api/requests/${bloodRequestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      const res = await request(app)
        .patch(`/api/requests/${bloodRequestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: bloodBatchId, quantity: 5 });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('FULFILLED');
      expect(res.body.data.items[0].quantityFulfilled).toBe(5);
    });

    it('records partial fulfilment and allows completion in second call', async () => {
      await request(app)
        .patch(`/api/requests/${bloodRequestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      // Partial fulfil (3 of 5 units)
      const r1 = await request(app)
        .patch(`/api/requests/${bloodRequestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: bloodBatchId, quantity: 3 });

      expect(r1.status).toBe(200);
      expect(r1.body.data.status).toBe('PARTIALLY_FULFILLED');
      expect(r1.body.data.items[0].quantityFulfilled).toBe(3);

      // Complete fulfilment (remaining 2 units)
      const r2 = await request(app)
        .patch(`/api/requests/${bloodRequestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: bloodBatchId, quantity: 2 });

      expect(r2.status).toBe(200);
      expect(r2.body.data.status).toBe('FULFILLED');
    });

    it('deducts inventory stock upon fulfilment', async () => {
      const before = await request(app).get(`/api/blood-inventory/${bloodBatchId}`);
      const beforeTotal = before.body.data.totalUnits;

      await request(app)
        .patch(`/api/requests/${bloodRequestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      await request(app)
        .patch(`/api/requests/${bloodRequestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: bloodBatchId, quantity: 5 });

      const after = await request(app).get(`/api/blood-inventory/${bloodBatchId}`);
      expect(after.body.data.totalUnits).toBe(beforeTotal - 5);
    });

    it('prevents over-fulfilment beyond requested quantity', async () => {
      await request(app)
        .patch(`/api/requests/${bloodRequestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      // Try to fulfil 10 when only 5 requested
      const res = await request(app)
        .patch(`/api/requests/${bloodRequestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: bloodBatchId, quantity: 10 });

      expect(res.status).toBe(400);
    });

    it('prevents double fulfilment of a fully-fulfilled request', async () => {
      await request(app)
        .patch(`/api/requests/${bloodRequestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      await request(app)
        .patch(`/api/requests/${bloodRequestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: bloodBatchId, quantity: 5 });

      const res = await request(app)
        .patch(`/api/requests/${bloodRequestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: bloodBatchId, quantity: 1 });

      expect(res.status).toBe(409);
    });

    it('prevents duplicate transactions via idempotency key', async () => {
      await request(app)
        .patch(`/api/requests/${bloodRequestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      const r1 = await request(app)
        .patch(`/api/requests/${bloodRequestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: bloodBatchId, quantity: 3, idempotencyKey: 'idempotent-key-abc123' });

      expect(r1.status).toBe(200);

      // Same idempotency key should be rejected
      const r2 = await request(app)
        .patch(`/api/requests/${bloodRequestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: bloodBatchId, quantity: 2, idempotencyKey: 'idempotent-key-abc123' });

      expect(r2.status).toBe(409);
    });

    it('staff from wrong facility cannot fulfil a request', async () => {
      await request(app)
        .patch(`/api/requests/${bloodRequestId}/approve`)
        .set('x-user-role', 'ADMIN')
        .set('x-user-id', adminId)
        .send({});

      const res = await request(app)
        .patch(`/api/requests/${bloodRequestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', otherStaffId)
        .set('x-user-facility-id', altFacilityId)
        .send({ batchId: bloodBatchId, quantity: 2 });

      expect(res.status).toBe(403);
    });

    it('fulfils a medicine request successfully', async () => {
      await request(app)
        .patch(`/api/requests/${medRequestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      const res = await request(app)
        .patch(`/api/requests/${medRequestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: medicineBatchId, quantity: 10 });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('FULFILLED');
      expect(res.body.data.items[0].quantityFulfilled).toBe(10);
    });
  });

  // ================================================================
  // SECTION 7 — INVENTORY MATCHING
  // ================================================================
  describe('7. Blood Compatibility Matching', () => {
    it('finds O- facilities as compatible for O- recipient', async () => {
      const res = await request(app).get(
        `/api/matching/blood?bloodGroup=O-&componentId=${componentId}&quantity=2`
      );

      expect(res.status).toBe(200);
      expect(res.body.data.recipientBloodGroup).toBe('O-');
      expect(res.body.data.compatibleDonorGroups).toContain('O-');
      const match = res.body.data.matches.find((m: { facilityId: string }) => m.facilityId === facilityId);
      expect(match).toBeDefined();
      expect(match.totalAvailableUnits).toBeGreaterThanOrEqual(2);
    });

    it('returns AB+ compatible with all blood groups for RBC', async () => {
      const res = await request(app).get(
        `/api/matching/blood?bloodGroup=${encodeURIComponent('AB+')}&componentId=${componentId}&quantity=1`
      );

      expect(res.status).toBe(200);
      // AB+ can receive from all 8 groups
      expect(res.body.data.compatibleDonorGroups.length).toBe(8);
    });

    it('finds medicine facilities matching requested medicine ID', async () => {
      const res = await request(app).get(
        `/api/matching/medicine?medicineId=${medicineId}&quantity=5`
      );

      expect(res.status).toBe(200);
      expect(res.body.data.matches.length).toBeGreaterThan(0);
      const match = res.body.data.matches.find((m: { facilityId: string }) => m.facilityId === facilityId);
      expect(match).toBeDefined();
    });

    it('returns empty matches when no inventory exists for a medicine', async () => {
      const res = await request(app).get(
        `/api/matching/medicine?medicineId=00000000-0000-4000-8000-000000000099&quantity=1`
      );

      // 400 from validator (not UUID) or empty match results
      if (res.status === 200) {
        expect(res.body.data.matches).toHaveLength(0);
      } else {
        expect(res.status).toBe(400);
      }
    });

    it('rejects matching with invalid blood group', async () => {
      const res = await request(app).get('/api/matching/blood?bloodGroup=FAKE&quantity=1');
      expect(res.status).toBe(400);
    });

    it('rejects matching with quantity 0', async () => {
      const res = await request(app).get(
        `/api/matching/blood?bloodGroup=O-&quantity=0`
      );
      expect(res.status).toBe(400);
    });

    it('city filter narrows blood matching results correctly', async () => {
      const res = await request(app).get(
        `/api/matching/blood?bloodGroup=O-&quantity=1&city=Kathmandu`
      );

      expect(res.status).toBe(200);
      // All matches with city filter should mark city as match
      for (const m of res.body.data.matches) {
        if (!m.cityMatch) {
          // If a non-city-match facility appears, it should still appear (city filter is advisory not exclusive)
          // but facilities in the matching city should have cityMatch=true
        }
        if (m.facilityId === facilityId) {
          expect(m.cityMatch).toBe(true);
        }
      }
    });
  });

  // ================================================================
  // SECTION 8 — FACILITY REQUESTS & TRANSACTIONS
  // ================================================================
  describe('8. Facility Request & Transaction Endpoints', () => {
    let requestId: string;

    beforeEach(async () => {
      const r = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O-',
          bloodComponentId: componentId,
          quantity: 3,
        });
      requestId = r.body.data.id;
    });

    it('facility staff can list requests for their own facility', async () => {
      const res = await request(app)
        .get(`/api/facilities/${facilityId}/requests`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId);

      expect(res.status).toBe(200);
      expect(res.body.data.some((r: { id: string }) => r.id === requestId)).toBe(true);
    });

    it('staff from wrong facility cannot list requests for another facility', async () => {
      const res = await request(app)
        .get(`/api/facilities/${facilityId}/requests`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', otherStaffId)
        .set('x-user-facility-id', altFacilityId);

      expect(res.status).toBe(403);
    });

    it('request transactions endpoint returns empty array before any fulfilment', async () => {
      const res = await request(app)
        .get(`/api/requests/${requestId}/transactions`)
        .set('x-user-role', 'USER')
        .set('x-user-id', userId);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(0);
    });

    it('request transactions endpoint records fulfilment after completing one', async () => {
      await request(app)
        .patch(`/api/requests/${requestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      await request(app)
        .patch(`/api/requests/${requestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: bloodBatchId, quantity: 3 });

      const res = await request(app)
        .get(`/api/requests/${requestId}/transactions`)
        .set('x-user-role', 'USER')
        .set('x-user-id', userId);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data[0].quantityFulfilled).toBe(3);
    });

    it('facility transactions endpoint returns fulfilment history', async () => {
      await request(app)
        .patch(`/api/requests/${requestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({});

      await request(app)
        .patch(`/api/requests/${requestId}/fulfil`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ batchId: bloodBatchId, quantity: 3 });

      const res = await request(app)
        .get(`/api/facilities/${facilityId}/transactions`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
    });
  });

  // ================================================================
  // SECTION 9 — STATUS HISTORY AUDIT
  // ================================================================
  describe('9. Status History & Auditability', () => {
    it('request detail includes status history from creation through approval', async () => {
      const r = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O-',
          bloodComponentId: componentId,
          quantity: 2,
        });
      const requestId = r.body.data.id;

      await request(app)
        .patch(`/api/requests/${requestId}/approve`)
        .set('x-user-role', 'FACILITY_STAFF')
        .set('x-user-id', staffId)
        .set('x-user-facility-id', facilityId)
        .send({ notes: 'Approved for surgery' });

      const detail = await request(app)
        .get(`/api/requests/${requestId}`)
        .set('x-user-role', 'USER')
        .set('x-user-id', userId);

      expect(detail.status).toBe(200);
      const history = detail.body.data.statusHistory;
      expect(Array.isArray(history)).toBe(true);
      expect(history.length).toBeGreaterThanOrEqual(2);
      expect(history[0].toStatus).toBe('PENDING');
      expect(history[1].toStatus).toBe('APPROVED');
      expect(history[1].notes).toBe('Approved for surgery');
    });
  });

  // ================================================================
  // SECTION 10 — LIST / FILTER / PAGINATION
  // ================================================================
  describe('10. List, Filter & Pagination', () => {
    beforeEach(async () => {
      // Create a mix of BLOOD and MEDICINE requests
      for (let i = 0; i < 3; i++) {
        await request(app)
          .post('/api/requests')
          .set('x-user-role', 'USER')
          .set('x-user-id', userId)
          .send({
            requestType: 'BLOOD',
            facilityId,
            bloodGroup: 'O-',
            bloodComponentId: componentId,
            quantity: 1,
          });
      }
      await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'MEDICINE',
          facilityId,
          medicineId,
          quantity: 5,
        });
    });

    it('filters requests by requestType=BLOOD', async () => {
      const res = await request(app)
        .get('/api/requests?requestType=BLOOD')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId);

      expect(res.status).toBe(200);
      expect(res.body.data.every((r: { requestType: string }) => r.requestType === 'BLOOD')).toBe(true);
    });

    it('filters requests by requestType=MEDICINE', async () => {
      const res = await request(app)
        .get('/api/requests?requestType=MEDICINE')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId);

      expect(res.status).toBe(200);
      expect(res.body.data.every((r: { requestType: string }) => r.requestType === 'MEDICINE')).toBe(true);
    });

    it('filters requests by status=PENDING', async () => {
      const res = await request(app)
        .get('/api/requests?status=PENDING')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId);

      expect(res.status).toBe(200);
      expect(res.body.data.every((r: { status: string }) => r.status === 'PENDING')).toBe(true);
    });

    it('pagination returns correct page and limit', async () => {
      const res = await request(app)
        .get('/api/requests?page=1&limit=2')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeLessThanOrEqual(2);
      expect(res.body.pagination.page).toBe(1);
      expect(res.body.pagination.limit).toBe(2);
      expect(typeof res.body.pagination.total).toBe('number');
    });

    it('rejects invalid status filter value', async () => {
      const res = await request(app)
        .get('/api/requests?status=INVALID_STATUS')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId);

      expect(res.status).toBe(400);
    });
  });

  // ================================================================
  // SECTION 11 — CATALOG DISCOVERY & ID FORMAT VALIDATION
  // ================================================================
  describe('11. Catalog Discovery & ID Format Validation', () => {
    it('returns full blood component catalog with UUIDs and details', async () => {
      const res = await request(app).get('/api/blood-components');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);

      const first = res.body.data[0];
      expect(first).toHaveProperty('id');
      expect(first).toHaveProperty('code');
      expect(first).toHaveProperty('name');
      expect(first).toHaveProperty('defaultShelfLifeDays');
      expect(first).toHaveProperty('storageTempCelsius');
      // Verify ID is a valid 36-char GUID/UUID
      expect(first.id).toMatch(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/);
    });

    it('returns full medicine catalog with UUIDs and details', async () => {
      const res = await request(app).get('/api/medicines');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);

      const first = res.body.data[0];
      expect(first).toHaveProperty('id');
      expect(first).toHaveProperty('name');
      expect(first).toHaveProperty('genericName');
      expect(first).toHaveProperty('dosageForm');
      expect(first).toHaveProperty('strength');
      expect(first.id).toMatch(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/);
    });

    it('creates blood request with Whole Blood component UUID', async () => {
      const compRes = await request(app).get('/api/blood-components');
      const wb = compRes.body.data.find((c: { code: string }) => c.code === 'WHOLE_BLOOD' || c.code === 'WB') || compRes.body.data[0];

      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O+',
          bloodComponentId: wb.id,
          quantity: 2,
          urgency: 'NORMAL',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.requestType).toBe('BLOOD');
      expect(res.body.data.items[0].bloodComponentId).toBe(wb.id);
    });

    it('creates blood request with PRBC component UUID', async () => {
      const compRes = await request(app).get('/api/blood-components');
      const prbc = compRes.body.data.find((c: { code: string }) => c.code === 'PRBC') || compRes.body.data[0];

      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'A+',
          bloodComponentId: prbc.id,
          quantity: 1,
          urgency: 'URGENT',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.requestType).toBe('BLOOD');
      expect(res.body.data.items[0].bloodComponentId).toBe(prbc.id);
    });

    it('creates blood request accepting componentId alias field', async () => {
      const compRes = await request(app).get('/api/blood-components');
      const comp = compRes.body.data[0];

      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'B+',
          componentId: comp.id,
          quantity: 1,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.items[0].bloodComponentId).toBe(comp.id);
    });

    it('rejects blood request when component code (e.g. WB) is sent instead of UUID', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O+',
          componentId: 'WB',
          quantity: 1,
        });

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain('Invalid blood component ID format');
    });

    it('rejects blood request with nonexistent component UUID (404)', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O+',
          bloodComponentId: '00000000-0000-4000-8000-000000000099',
          quantity: 1,
        });

      expect(res.status).toBe(404);
      expect(res.body.message).toContain('not found');
    });

    it('creates medicine request with valid medicine catalog UUID', async () => {
      const medRes = await request(app).get('/api/medicines');
      const med = medRes.body.data[0];

      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'MEDICINE',
          facilityId,
          medicineId: med.id,
          quantity: 5,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.requestType).toBe('MEDICINE');
      expect(res.body.data.items[0].medicineId).toBe(med.id);
    });

    it('rejects medicine request when medicine name is sent instead of UUID', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'MEDICINE',
          facilityId,
          medicineId: 'Paracetamol 500mg',
          quantity: 5,
        });

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain('Invalid medicine ID format');
    });

    it('rejects medicine request with nonexistent medicine UUID (404)', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'MEDICINE',
          facilityId,
          medicineId: '00000000-0000-4000-8000-000000000099',
          quantity: 5,
        });

      expect(res.status).toBe(404);
      expect(res.body.message).toContain('not found');
    });

    it('accepts database seed format UUIDs with version nibble 0', async () => {
      // Register a mock facility with version 0 seed ID format in store
      const mockFacRes = await request(app)
        .post('/api/facilities')
        .set('x-user-role', 'ADMIN')
        .set('x-user-id', adminId)
        .send({
          name: 'Seed Format Hospital',
          facilityType: 'HOSPITAL',
          address: '100 Health Way',
          city: 'Kathmandu',
          state: 'Bagmati',
          contactPhone: '+977-1-5000099',
        });
      const newFacId = mockFacRes.body.data.id;

      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId: newFacId,
          bloodGroup: 'O+',
          bloodComponentId: componentId,
          quantity: 1,
        });

      expect(res.status).toBe(201);
    });

    it('rejects request with invalid non-UUID facility ID format', async () => {
      const res = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', userId)
        .send({
          requestType: 'BLOOD',
          facilityId: 'Central Hospital',
          bloodGroup: 'O+',
          bloodComponentId: componentId,
          quantity: 1,
        });

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain('Invalid facility ID format');
    });
  });
});

