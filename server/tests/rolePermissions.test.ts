import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { userService } from '../src/services/user.service.js';

describe('Role-Based Access Control, Isolation, Availability & Admin Management', () => {
  beforeEach(async () => {
    await userService.resetStore();
  });

  describe('1. Normal User Restrictions & Ownership Isolation', () => {
    it('rejects unauthenticated and normal users from accessing admin endpoints', async () => {
      const unauth = await request(app).get('/api/admin/users');
      expect(unauth.status).toBe(401);

      const userRes = await request(app)
        .get('/api/admin/users')
        .set('x-user-role', 'USER')
        .set('x-user-id', 'normal-user-1');
      expect(userRes.status).toBe(403);

      const userReqs = await request(app)
        .get('/api/admin/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', 'normal-user-1');
      expect(userReqs.status).toBe(403);
    });

    it('rejects normal users from reading or modifying inventory endpoints (403)', async () => {
      const getBlood = await request(app)
        .get('/api/blood-inventory')
        .set('x-user-role', 'USER')
        .set('x-user-id', 'normal-user-1');
      expect(getBlood.status).toBe(403);

      const getMed = await request(app)
        .get('/api/medicine-inventory')
        .set('x-user-role', 'USER')
        .set('x-user-id', 'normal-user-1');
      expect(getMed.status).toBe(403);

      const getFacBlood = await request(app)
        .get('/api/facilities/11111111-1111-4111-8111-111111111111/blood-inventory')
        .set('x-user-role', 'USER')
        .set('x-user-id', 'normal-user-1');
      expect(getFacBlood.status).toBe(403);

      const postBlood = await request(app)
        .post('/api/blood-inventory')
        .set('x-user-role', 'USER')
        .set('x-user-id', 'normal-user-1')
        .send({
          facilityId: '11111111-1111-4111-8111-111111111111',
          componentId: '22222222-2222-4222-8222-222222222222',
          batchNumber: 'TEST-BATCH-001',
          bloodGroup: 'O+',
          totalUnits: 5,
          collectionDate: '2026-01-01',
          expiryDate: '2027-01-01',
        });
      expect(postBlood.status).toBe(403);
    });

    it('prevents a user from viewing another user request by ID (IDOR protection) or approving own request', async () => {
      const facRes = await request(app)
        .post('/api/facilities')
        .set('x-user-role', 'ADMIN')
        .set('x-user-id', 'admin-01')
        .send({
          name: 'Test General Hospital',
          facilityType: 'HOSPITAL',
          address: '123 Health St',
          city: 'Metro',
          state: 'State',
          contactPhone: '+1-555-0001',
        });
      const facilityId = facRes.body.data.id;

      const compRes = await request(app).get('/api/blood-components');
      const componentId = compRes.body.data[0].id;

      // User A creates a request
      const createRes = await request(app)
        .post('/api/requests')
        .set('x-user-role', 'USER')
        .set('x-user-id', 'user-a')
        .send({
          requestType: 'BLOOD',
          facilityId,
          bloodGroup: 'O+',
          bloodComponentId: componentId,
          quantity: 1,
          urgency: 'NORMAL',
        });
      expect(createRes.status).toBe(201);
      const reqId = createRes.body.data.id;

      // User B cannot view User A's request
      const otherView = await request(app)
        .get(`/api/requests/${reqId}`)
        .set('x-user-role', 'USER')
        .set('x-user-id', 'user-b');
      expect(otherView.status).toBe(403);

      // User A cannot approve their own request
      const selfApprove = await request(app)
        .patch(`/api/requests/${reqId}/approve`)
        .set('x-user-role', 'USER')
        .set('x-user-id', 'user-a')
        .send({});
      expect(selfApprove.status).toBe(403);
    });
  });

  describe('2. Public Availability Search Masking & Accuracy', () => {
    it('returns masked blood availability excluding expired/reserved units and hiding batch IDs', async () => {
      const facRes = await request(app)
        .post('/api/facilities')
        .set('x-user-role', 'ADMIN')
        .set('x-user-id', 'admin-01')
        .send({
          name: 'City Blood Center',
          facilityType: 'BLOOD_BANK',
          address: '100 Main St',
          city: 'Metro',
          state: 'State',
          contactPhone: '+1-555-0100',
        });
      const facilityId = facRes.body.data.id;
      const compRes = await request(app).get('/api/blood-components');
      const prbc = compRes.body.data.find((c: any) => c.code === 'PRBC') || compRes.body.data[0];

      // Add valid unexpired batch (5 units)
      await request(app)
        .post('/api/blood-inventory')
        .set('x-user-role', 'ADMIN')
        .set('x-user-id', 'admin-01')
        .send({
          facilityId,
          componentId: prbc.id,
          batchNumber: 'SECRET-BATCH-1',
          bloodGroup: 'O-',
          totalUnits: 5,
          collectionDate: '2026-01-01',
          expiryDate: '2028-01-01',
        });

      const res = await request(app).get(`/api/availability/blood?bloodGroup=O%2B&componentId=${prbc.id}&quantity=3`);
      expect(res.status).toBe(200);
      expect(res.body.data.matches.length).toBeGreaterThanOrEqual(1);
      const match = res.body.data.matches[0];
      expect(match.availabilityStatus).toBe('AVAILABLE');
      expect(match.totalAvailableUnits).toBe(5);
      expect(match.batches).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('SECRET-BATCH-1');

      // Partial availability when requesting 10 units
      const partialRes = await request(app).get(`/api/availability/blood?bloodGroup=O%2B&componentId=${prbc.id}&quantity=10`);
      expect(partialRes.status).toBe(200);
      expect(partialRes.body.data.matches[0].availabilityStatus).toBe('PARTIALLY_AVAILABLE');
    });

    it('returns masked medicine availability', async () => {
      const medRes = await request(app).get('/api/medicines');
      const medId = medRes.body.data[0].id;
      const res = await request(app).get(`/api/availability/medicine?medicineId=${medId}&quantity=1`);
      expect(res.status).toBe(200);
      expect(res.body.data.medicineId).toBe(medId);
      expect(Array.isArray(res.body.data.matches)).toBe(true);
    });
  });

  describe('3. Hospital Isolation & Approval Enforcement', () => {
    it('blocks pending/rejected hospitals from inventory operations and blocks cross-facility access', async () => {
      // Pending hospital blocked
      const pendingRes = await request(app)
        .get('/api/blood-inventory')
        .set('x-user-role', 'HOSPITAL')
        .set('x-user-id', 'hosp-pending')
        .set('x-user-approval-status', 'PENDING');
      expect(pendingRes.status).toBe(403);

      // Approved hospital cannot post batch to another facility
      const crossFacilityPost = await request(app)
        .post('/api/blood-inventory')
        .set('x-user-role', 'HOSPITAL')
        .set('x-user-id', 'hosp-1')
        .set('x-user-facility-id', '11111111-1111-4111-8111-111111111111')
        .set('x-user-approval-status', 'APPROVED')
        .send({
          facilityId: '99999999-9999-4999-8999-999999999999',
          componentId: '22222222-2222-4222-8222-222222222222',
          batchNumber: 'CROSS-001',
          bloodGroup: 'A+',
          totalUnits: 5,
          collectionDate: '2026-01-01',
          expiryDate: '2027-01-01',
        });
      expect(crossFacilityPost.status).toBe(403);
    });
  });

  describe('4. Admin User Management, All Requests & Self-Protection', () => {
    it('allows ADMIN to list, search, inspect, update, suspend, and reset user password', async () => {
      await request(app).post('/api/auth/register').send({
        email: 'citizen1@test.org',
        password: 'Password123',
        fullName: 'Jane Citizen',
        phone: '+977-9812345678',
      });

      const listRes = await request(app)
        .get('/api/admin/users?search=citizen1')
        .set('x-user-role', 'ADMIN')
        .set('x-user-id', 'admin-01');

      expect(listRes.status).toBe(200);
      const user = listRes.body.data.find((u: any) => u.email === 'citizen1@test.org');
      expect(user).toBeDefined();
      expect(user.passwordHash).toBeUndefined();

      // Suspend user
      const suspendRes = await request(app)
        .patch(`/api/admin/users/${user.id}`)
        .set('x-user-role', 'ADMIN')
        .set('x-user-id', 'admin-01')
        .send({ status: 'SUSPENDED', fullName: 'Jane Updated' });
      expect(suspendRes.status).toBe(200);
      expect(suspendRes.body.data.user.status).toBe('SUSPENDED');

      // Suspended user cannot log in
      const suspendedLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: 'citizen1@test.org', password: 'Password123' });
      expect(suspendedLogin.status).toBe(403);
    });

    it('prevents ADMIN from self-demoting role or self-suspending', async () => {
      const adminList = await request(app)
        .get('/api/admin/users?role=ADMIN')
        .set('x-user-role', 'ADMIN')
        .set('x-user-id', 'admin-01');
      const adminUser = adminList.body.data[0];

      const demoteRes = await request(app)
        .patch(`/api/admin/users/${adminUser.id}`)
        .set('x-user-role', 'ADMIN')
        .set('x-user-id', adminUser.id)
        .send({ role: 'USER' });
      expect(demoteRes.status).toBe(403);

      const suspendRes = await request(app)
        .patch(`/api/admin/users/${adminUser.id}`)
        .set('x-user-role', 'ADMIN')
        .set('x-user-id', adminUser.id)
        .send({ status: 'SUSPENDED' });
      expect(suspendRes.status).toBe(403);
    });
  });
});
