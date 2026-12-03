import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { userService } from '../src/services/user.service.js';
import { resetRateLimits } from '../src/middleware/rateLimit.middleware.js';

describe('Rate limiting on public authentication endpoints', () => {
  beforeEach(async () => {
    process.env.RATE_LIMIT_IN_TESTS = 'true';
    resetRateLimits();
    await userService.resetStore();
  });

  afterEach(() => {
    delete process.env.RATE_LIMIT_IN_TESTS;
    resetRateLimits();
  });

  const user = {
    email: 'rate.limit@example.com',
    password: 'SecurePassword123!',
    fullName: 'Rate Limit Tester',
    phone: '+1-555-0100',
  };

  it('blocks sign-in with HTTP 429 after 10 failed attempts', async () => {
    for (let i = 0; i < 10; i++) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'WrongPassword1!' });
      expect(res.status).toBe(401);
    }

    const blocked = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'WrongPassword1!' });

    expect(blocked.status).toBe(429);
    expect(blocked.body.status).toBe('error');
    expect(blocked.body.message).toMatch(/too many failed sign-in attempts/i);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('never counts successful sign-ins, so normal users are not blocked', async () => {
    await request(app).post('/api/auth/register').send(user);

    for (let i = 0; i < 15; i++) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: user.email, password: user.password });
      expect(res.status).toBe(200);
    }
  });

  it('limits registrations to 10 per hour from the same network', async () => {
    for (let i = 0; i < 10; i++) {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...user, email: `person${i}@example.com` });
      expect(res.status).toBe(201);
    }

    const blocked = await request(app)
      .post('/api/auth/register')
      .send({ ...user, email: 'one.more@example.com' });

    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toMatch(/too many registration attempts/i);
  });

  it('does not limit protected endpoints such as /api/auth/me', async () => {
    for (let i = 0; i < 15; i++) {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    }
  });
});
