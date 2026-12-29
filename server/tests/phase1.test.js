process.env.NODE_ENV = 'test';

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { calculateProductivityScore, computeLevelInfo } from '../src/utils/productivityScore.js';

let mongod;
let app;

describe('CHRONOVA Phase 1 — Unit Tests (Productivity Score & Levels)', () => {
  it('returns null score on rest days with no commitments (no unfair penalty)', () => {
    const res = calculateProductivityScore({
      tasksCompleted: 0,
      tasksTotal: 0,
      focusMinutes: 0,
      focusTargetMinutes: 480,
      habitsCompleted: 0,
      habitsTotal: 0,
      deadlinesOnTime: 0,
      deadlinesTotal: 0,
      isRestDay: true,
    });
    assert.equal(res.score, null);
    assert.equal(res.hasCommitments, false);
  });

  it('normalizes active weights fairly when some components have no commitments', () => {
    const res = calculateProductivityScore({
      tasksCompleted: 4,
      tasksTotal: 4, // 100% of weight 40
      focusMinutes: 240,
      focusTargetMinutes: 480, // 50% of weight 30
      habitsCompleted: 0,
      habitsTotal: 0, // excluded
      deadlinesOnTime: 0,
      deadlinesTotal: 0, // excluded
      isRestDay: false,
    });
    // (1*40 + 0.5*30) / (40 + 30) = 55 / 70 = 78.57 -> 79
    assert.equal(res.score, 79);
    assert.equal(res.activeWeightTotal, 70);
  });

  it('computes level info accurately', () => {
    const lvl1 = computeLevelInfo(100);
    assert.equal(lvl1.level, 1);
    assert.equal(lvl1.title, 'Beginner');
    assert.equal(lvl1.progressPercentage, 40);

    const lvl3 = computeLevelInfo(1000);
    assert.equal(lvl3.level, 3);
    assert.equal(lvl3.title, 'Focus Explorer');
  });
});

describe('CHRONOVA Phase 1 — API, Auth & Isolation Tests', () => {
  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    app = createApp();
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    const collections = await mongoose.connection.db.collections();
    for (const col of collections) {
      await col.deleteMany({});
    }
  });

  const registerUser = async (payload = {}) => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: payload.name || 'Alex Mercer',
        email: payload.email || 'alex@chronova.app',
        password: payload.password || 'Chronova123',
        timezone: payload.timezone || 'UTC',
      });
    return res;
  };

  it('GET /api/health returns healthy status', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.database, 'connected');
  });

  it('registers a user, seeds default categories, and sets httpOnly refresh cookie', async () => {
    const res = await registerUser();
    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.accessToken);
    assert.equal(res.body.data.user.email, 'alex@chronova.app');
    assert.equal(res.body.data.user.passwordHash, undefined);
    assert.ok(Array.isArray(res.headers['set-cookie']));
    assert.match(res.headers['set-cookie'][0], /chronova_rt=/);
    assert.match(res.headers['set-cookie'][0], /HttpOnly/i);

    const catsRes = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${res.body.data.accessToken}`);
    assert.equal(catsRes.status, 200);
    assert.equal(catsRes.body.data.categories.length, 5);
  });

  it('rejects duplicate email registration', async () => {
    await registerUser();
    const dup = await registerUser();
    assert.equal(dup.status, 409);
  });

  it('validates login credentials and rejects unauthenticated requests', async () => {
    await registerUser();

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alex@chronova.app', password: 'WrongPassword1' });
    assert.equal(badLogin.status, 401);

    const unauth = await request(app).get('/api/auth/me');
    assert.equal(unauth.status, 401);

    const goodLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alex@chronova.app', password: 'Chronova123' });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.body.data.accessToken);
  });

  it('rotates refresh tokens and detects token reuse', async () => {
    const agent = request.agent(app);
    const regRes = await agent.post('/api/auth/register').send({
      name: 'Taylor',
      email: 'taylor@chronova.app',
      password: 'Password123',
    });
    const oldCookie = regRes.headers['set-cookie'][0].split(';')[0];

    const refRes = await request(app).post('/api/auth/refresh').set('Cookie', oldCookie);
    assert.equal(refRes.status, 200);
    assert.ok(refRes.body.data.accessToken);

    // Reusing old token must fail
    const reuseRes = await request(app).post('/api/auth/refresh').set('Cookie', oldCookie);
    assert.equal(reuseRes.status, 401);
  });

  it('handles concurrent sign-in requests without VersionError (HTTP 500)', async () => {
    await registerUser({ email: 'concurrent@chronova.app', password: 'Password123' });

    const [r1, r2, r3] = await Promise.all([
      request(app).post('/api/auth/login').send({ email: 'concurrent@chronova.app', password: 'Password123' }),
      request(app).post('/api/auth/login').send({ email: 'concurrent@chronova.app', password: 'Password123' }),
      request(app).post('/api/auth/login').send({ email: 'concurrent@chronova.app', password: 'Password123' }),
    ]);

    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 200);
  });

  it('updates profile, preferences, and enforces scoreWeights sum = 100', async () => {
    const reg = await registerUser();
    const token = reg.body.data.accessToken;

    const profRes = await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Alex Updated', timezone: 'Asia/Kolkata' });
    assert.equal(profRes.status, 200);
    assert.equal(profRes.body.data.user.name, 'Alex Updated');
    assert.equal(profRes.body.data.user.timezone, 'Asia/Kolkata');

    const badPrefs = await request(app)
      .patch('/api/auth/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ scoreWeights: { tasks: 50, focus: 50, habits: 10, deadlines: 10 } });
    assert.equal(badPrefs.status, 400);

    const goodPrefs = await request(app)
      .patch('/api/auth/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ theme: 'light', dailyFocusTargetMinutes: 360 });
    assert.equal(goodPrefs.status, 200);
    assert.equal(goodPrefs.body.data.user.preferences.theme, 'light');
    assert.equal(goodPrefs.body.data.user.preferences.dailyFocusTargetMinutes, 360);
  });

  it('enforces multi-user data isolation on categories', async () => {
    const userA = await registerUser({ email: 'a@chronova.app', name: 'User A' });
    const userB = await registerUser({ email: 'b@chronova.app', name: 'User B' });

    const created = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${userA.body.data.accessToken}`)
      .send({ name: 'Deep Work', color: '#6D28D9', icon: 'zap' });
    assert.equal(created.status, 201);
    const catId = created.body.data.category.id;

    // User B cannot update or delete User A's category
    const patchAttempt = await request(app)
      .patch(`/api/categories/${catId}`)
      .set('Authorization', `Bearer ${userB.body.data.accessToken}`)
      .send({ name: 'Hacked' });
    assert.equal(patchAttempt.status, 404);

    const deleteAttempt = await request(app)
      .delete(`/api/categories/${catId}`)
      .set('Authorization', `Bearer ${userB.body.data.accessToken}`);
    assert.equal(deleteAttempt.status, 404);
  });

  it('returns real empty dashboard overview without fake stats', async () => {
    const reg = await registerUser();
    const res = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${reg.body.data.accessToken}`);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.overview.totalTasks, 0);
    assert.equal(res.body.data.overview.completedTasks, 0);
    assert.equal(res.body.data.overview.todayFocusMinutes, 0);
    assert.equal(res.body.data.meta.hasAnyData, false);
    assert.equal(res.body.data.focus.weeklySeries.length, 7);
    assert.equal(res.body.data.rewards.xp, 0);
    assert.equal(res.body.data.rewards.coins, 0);
  });
});
