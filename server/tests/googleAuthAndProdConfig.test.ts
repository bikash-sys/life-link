import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { userService } from '../src/services/user.service.js';
import { userRepository } from '../src/repositories/user.repository.js';
import { OAuth2Client } from 'google-auth-library';

describe('Google OAuth Authentication & Production Config Readiness', () => {
  const originalEnv = { ...process.env };

  beforeEach(async () => {
    await userService.resetStore();
    process.env.GOOGLE_CLIENT_ID = 'test-google-client-id.apps.googleusercontent.com';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  it('creates a new normal USER account for first-time Google sign-in and issues JWT', async () => {
    vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-1001',
        email: 'new.google.user@example.com',
        email_verified: true,
        name: 'Google New User',
        aud: 'test-google-client-id.apps.googleusercontent.com',
      }),
    } as any);

    const res = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'valid-mock-google-id-token-123456' });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.role).toBe('USER');
    expect(res.body.data.user.email).toBe('new.google.user@example.com');
    expect(res.body.data.user.googleId).toBe('google-sub-1001');
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('safely links verified Google identity to existing email/password user without overwriting password', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      email: 'existing.user@example.com',
      password: 'Password123!',
      fullName: 'Existing User',
      phone: '+91-9800000010',
    });
    expect(reg.status).toBe(201);

    vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-existing-1',
        email: 'existing.user@example.com',
        email_verified: true,
        name: 'Existing User',
        aud: 'test-google-client-id.apps.googleusercontent.com',
      }),
    } as any);

    const gRes = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'valid-mock-google-id-token-existing' });

    expect(gRes.status).toBe(200);
    expect(gRes.body.data.user.id).toBe(reg.body.data.user.id);
    expect(gRes.body.data.user.googleId).toBe('google-sub-existing-1');

    // Original password must remain intact
    const pwRes = await request(app).post('/api/auth/login').send({
      email: 'existing.user@example.com',
      password: 'Password123!',
    });
    expect(pwRes.status).toBe(200);
  });

  it('rejects conflicting Google identity for an email already linked to a different Google account', async () => {
    await userRepository.create({
      email: 'linked@example.com',
      passwordHash: 'hash',
      googleId: 'google-sub-original',
      authProvider: 'GOOGLE',
      fullName: 'Linked User',
      phone: '+91-9800000011',
      role: 'USER',
      approvalStatus: 'APPROVED',
    });

    vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-attacker',
        email: 'linked@example.com',
        email_verified: true,
        name: 'Attacker',
        aud: 'test-google-client-id.apps.googleusercontent.com',
      }),
    } as any);

    const res = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'valid-mock-google-id-token-conflict' });

    expect(res.status).toBe(409);
  });

  it('rejects unverified Google email, invalid/expired tokens, and audience mismatches', async () => {
    vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValueOnce({
      getPayload: () => ({
        sub: 'google-sub-unverified',
        email: 'unverified@example.com',
        email_verified: false,
        name: 'Unverified',
        aud: 'test-google-client-id.apps.googleusercontent.com',
      }),
    } as any);

    const unverifiedRes = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'valid-mock-google-id-token-unverified' });
    expect(unverifiedRes.status).toBe(401);

    vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockRejectedValueOnce(new Error('Token expired'));
    const expiredRes = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'expired-mock-google-id-token-1234' });
    expect(expiredRes.status).toBe(401);

    vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValueOnce({
      getPayload: () => ({
        sub: 'google-sub-wrong-aud',
        email: 'wrongaud@example.com',
        email_verified: true,
        name: 'Wrong Aud',
        aud: 'different-client-id.apps.googleusercontent.com',
      }),
    } as any);
    const audRes = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'valid-mock-google-id-token-wrong-aud' });
    expect(audRes.status).toBe(401);
  });

  it('blocks role escalation or client-supplied email/role fields in POST /api/auth/google', async () => {
    const res = await request(app).post('/api/auth/google').send({
      idToken: 'valid-mock-google-id-token-1234',
      role: 'ADMIN',
      email: 'spoofed@example.com',
    });
    expect(res.status).toBe(400);
  });

  it('responds 200 on /api/health and /api/health/ready and enforces CORS allowlist', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);

    const ready = await request(app).get('/api/health/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.status).toBe('ok');

    process.env.FRONTEND_URL = 'https://lifelink-app.vercel.app';
    const allowedCors = await request(app)
      .options('/api/health')
      .set('Origin', 'https://lifelink-app.vercel.app');
    expect(allowedCors.headers['access-control-allow-origin']).toBe('https://lifelink-app.vercel.app');

    const blockedCors = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil-site.example.com');
    expect(blockedCors.status).toBe(500);
  });
});
