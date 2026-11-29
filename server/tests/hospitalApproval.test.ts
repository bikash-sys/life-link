import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { userService } from '../src/services/user.service.js';

describe('Admin Account & Hospital Approval System', () => {
  beforeEach(async () => {
    await userService.resetStore();
  });

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@lifelink.org';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@LifeLink2026!';

  const validNormalUser = {
    email: 'normal.patient@example.com',
    password: 'PatientPassword123!',
    fullName: 'Normal Patient',
    phone: '+1-555-0188',
  };

  const validHospital = {
    hospitalName: 'Mercy General Hospital',
    email: 'contact@mercygeneral.org',
    contactPerson: 'Dr. Sarah Connor',
    phone: '+1-555-7788',
    address: '100 Medical Center Blvd, Metropolis, NY',
    password: 'HospitalSecret2026!',
  };

  describe('Predefined Admin Account Bootstrapping', () => {
    it('creates predefined admin account idempotently with ADMIN role', async () => {
      const admin = await userService.bootstrapAdminAccount();
      expect(admin.email).toBe(adminEmail.toLowerCase());
      expect(admin.role).toBe('ADMIN');
      expect(admin.approvalStatus).toBe('APPROVED');
      expect(admin).not.toHaveProperty('passwordHash');

      // Second invocation does not duplicate or error
      const admin2 = await userService.bootstrapAdminAccount();
      expect(admin2.id).toBe(admin.id);
    });

    it('allows predefined admin account to login with correct credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: adminEmail,
          password: adminPassword,
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.user.role).toBe('ADMIN');
      expect(res.body.data).toHaveProperty('token');
    });

    it('rejects public registration attempting to assign ADMIN role', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          ...validNormalUser,
          role: 'ADMIN',
        });

      expect(res.status).toBe(403);
      expect(res.body.status).toBe('error');
    });

    it('rejects public registration attempting to assign HOSPITAL role directly', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          ...validNormalUser,
          role: 'HOSPITAL',
        });

      expect(res.status).toBe(403);
      expect(res.body.status).toBe('error');
    });
  });

  describe('Normal User Lifecycle', () => {
    it('allows normal user to register and logs in immediately without approval', async () => {
      const regRes = await request(app)
        .post('/api/auth/register')
        .send(validNormalUser);

      expect(regRes.status).toBe(201);
      expect(regRes.body.data.user.role).toBe('USER');
      expect(regRes.body.data.user.approvalStatus).toBe('APPROVED');

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: validNormalUser.email,
          password: validNormalUser.password,
        });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.user.role).toBe('USER');
    });
  });

  describe('Hospital Registration & Approval Workflow', () => {
    it('registers hospital with PENDING status and does not issue immediate login token', async () => {
      const res = await request(app)
        .post('/api/auth/register-hospital')
        .send(validHospital);

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.message).toBe('Your hospital registration is pending admin approval.');
      expect(res.body.data.role).toBe('HOSPITAL');
      expect(res.body.data.approvalStatus).toBe('PENDING');
      expect(res.body.data.hospitalName).toBe('Mercy General Hospital');
      expect(res.body.data.contactPerson).toBe('Dr. Sarah Connor');
      expect(res.body.data.address).toBe('100 Medical Center Blvd, Metropolis, NY');
      expect(res.body.data).not.toHaveProperty('passwordHash');
      expect(res.body).not.toHaveProperty('token');
    });

    it('blocks pending hospital from logging in with 403 Forbidden', async () => {
      await request(app)
        .post('/api/auth/register-hospital')
        .send(validHospital);

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: validHospital.email,
          password: validHospital.password,
        });

      expect(loginRes.status).toBe(403);
      expect(loginRes.body.status).toBe('error');
      expect(loginRes.body.message).toBe('Your hospital registration is pending admin approval.');
    });

    it('rejects unauthenticated requests to admin hospital management endpoints', async () => {
      const res = await request(app).get('/api/admin/hospitals');
      expect(res.status).toBe(401);
    });

    it('rejects non-admin users from accessing admin hospital endpoints', async () => {
      // Register and login normal user
      const userReg = await request(app)
        .post('/api/auth/register')
        .send(validNormalUser);
      const userToken = userReg.body.data.token;

      const res = await request(app)
        .get('/api/admin/hospitals')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(403);
    });

    it('allows admin to list hospital applications and filter by status', async () => {
      // Register hospital
      const regRes = await request(app)
        .post('/api/auth/register-hospital')
        .send(validHospital);
      const hospitalId = regRes.body.data.id;

      // Admin login
      const adminLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: adminEmail, password: adminPassword });
      const adminToken = adminLogin.body.data.token;

      // List all hospitals
      const listAll = await request(app)
        .get('/api/admin/hospitals')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(listAll.status).toBe(200);
      expect(listAll.body.data.hospitals).toHaveLength(1);
      expect(listAll.body.data.hospitals[0].id).toBe(hospitalId);
      expect(listAll.body.data.hospitals[0].approvalStatus).toBe('PENDING');

      // Filter by PENDING
      const listPending = await request(app)
        .get('/api/admin/hospitals?status=PENDING')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(listPending.status).toBe(200);
      expect(listPending.body.data.hospitals).toHaveLength(1);

      // Filter by APPROVED (should be empty initially)
      const listApproved = await request(app)
        .get('/api/admin/hospitals?status=APPROVED')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(listApproved.status).toBe(200);
      expect(listApproved.body.data.hospitals).toHaveLength(0);
    });

    it('allows admin to approve hospital, enabling hospital to log in', async () => {
      const regRes = await request(app)
        .post('/api/auth/register-hospital')
        .send(validHospital);
      const hospitalId = regRes.body.data.id;

      const adminLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: adminEmail, password: adminPassword });
      const adminToken = adminLogin.body.data.token;

      // Approve hospital
      const approveRes = await request(app)
        .post(`/api/admin/hospitals/${hospitalId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(approveRes.status).toBe(200);
      expect(approveRes.body.status).toBe('success');
      expect(approveRes.body.data.hospital.approvalStatus).toBe('APPROVED');

      // Hospital can now log in
      const hospitalLogin = await request(app)
        .post('/api/auth/login')
        .send({
          email: validHospital.email,
          password: validHospital.password,
        });

      expect(hospitalLogin.status).toBe(200);
      expect(hospitalLogin.body.data.user.role).toBe('HOSPITAL');
      expect(hospitalLogin.body.data.user.approvalStatus).toBe('APPROVED');
      expect(hospitalLogin.body.data).toHaveProperty('token');
    });

    it('allows admin to reject hospital and blocks rejected hospital from logging in', async () => {
      const regRes = await request(app)
        .post('/api/auth/register-hospital')
        .send(validHospital);
      const hospitalId = regRes.body.data.id;

      const adminLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: adminEmail, password: adminPassword });
      const adminToken = adminLogin.body.data.token;

      // Reject hospital
      const rejectRes = await request(app)
        .post(`/api/admin/hospitals/${hospitalId}/reject`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.status).toBe('success');
      expect(rejectRes.body.data.hospital.approvalStatus).toBe('REJECTED');

      // Hospital login is forbidden
      const hospitalLogin = await request(app)
        .post('/api/auth/login')
        .send({
          email: validHospital.email,
          password: validHospital.password,
        });

      expect(hospitalLogin.status).toBe(403);
      expect(hospitalLogin.body.message).toContain('rejected');
    });
  });
});
