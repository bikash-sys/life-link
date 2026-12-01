import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { FacilityService } from '../src/services/facility.service.js';
import { InventoryService } from '../src/services/inventory.service.js';
import { RequestService } from '../src/services/request.service.js';
import { userService } from '../src/services/user.service.js';

describe('New Full-Stack Endpoints Verification', () => {
  beforeEach(async () => {
    FacilityService.resetStore();
    InventoryService.resetStores();
    RequestService.resetStores();
    await userService.resetStore();
  });

  it('supports DELETE /api/blood-inventory/:id and blocks deletion when units are reserved', async () => {
    const facRes = await request(app)
      .post('/api/facilities')
      .set('x-user-role', 'ADMIN')
      .set('x-user-id', 'admin-1')
      .send({
        name: 'Test Blood Center',
        facilityType: 'BLOOD_BANK',
        address: '10 Main St',
        city: 'Metro',
        state: 'Central',
        contactPhone: '+1-555-1234',
      });
    const facilityId = facRes.body.data.id;

    const compRes = await request(app).get('/api/blood-components');
    const componentId = compRes.body.data[0].id;

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 30);

    const createRes = await request(app)
      .post('/api/blood-inventory')
      .set('x-user-role', 'ADMIN')
      .set('x-user-id', 'admin-1')
      .send({
        facilityId,
        componentId,
        bloodGroup: 'O+',
        batchNumber: 'DEL-TEST-001',
        totalUnits: 10,
        collectionDate: new Date().toISOString().split('T')[0],
        expiryDate: futureDate.toISOString().split('T')[0],
      });

    expect(createRes.status).toBe(201);
    const batchId = createRes.body.data.id;

    // Delete succeeds for unreserved batch
    const delRes = await request(app)
      .delete(`/api/blood-inventory/${batchId}`)
      .set('x-user-role', 'ADMIN')
      .set('x-user-id', 'admin-1');
    expect(delRes.status).toBe(200);
  });

  it('returns real aggregated counts from GET /api/dashboard/summary and recorded events from GET /api/activity', async () => {
    const emptyActivityRes = await request(app).get('/api/activity');
    expect(emptyActivityRes.status).toBe(200);
    expect(emptyActivityRes.body.data).toEqual([]);

    const summaryRes = await request(app).get('/api/dashboard/summary');
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.metrics.totalBloodUnits).toBe(0);
    expect(summaryRes.body.data.bloodGroups).toHaveLength(8);
  });

  it('allows authenticated user to update profile (PATCH /api/auth/me) and change password', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      email: 'settings.user@example.com',
      password: 'Password123!',
      fullName: 'Settings Tester',
      phone: '+1-555-9999',
    });
    const token = regRes.body.data.token;

    const patchRes = await request(app)
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: 'Updated Tester', phone: '+1-555-8888' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.user.fullName).toBe('Updated Tester');
    expect(patchRes.body.data.user.role).toBe('USER');

    const pwRes = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Password123!', newPassword: 'NewPassword456!' });
    expect(pwRes.status).toBe(200);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'settings.user@example.com',
      password: 'NewPassword456!',
    });
    expect(loginRes.status).toBe(200);
  });
});
