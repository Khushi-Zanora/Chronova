process.env.NODE_ENV = 'test';

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

let mongod;
let app;

describe('CHRONOVA Phase 4 — Atomic Rewards, Achievements & Shop Tests', () => {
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

  async function register(email = 'rewards@chronova.app') {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Reward User',
      email,
      password: 'Password123',
    });
    return res.body.data.accessToken;
  }

  it('awards XP idempotently on task completion and prevents duplicates on reopen', async () => {
    const token = await register();

    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'High priority task', priority: 'high' });
    const tid = taskRes.body.data.task.id;

    await request(app).post(`/api/tasks/${tid}/complete`).set('Authorization', `Bearer ${token}`);
    const afterFirst = await request(app).get('/api/rewards').set('Authorization', `Bearer ${token}`);
    // 20 XP (high task) + 25 XP (first_task achievement) = 45 XP; 10 coins (first_task)
    assert.equal(afterFirst.body.data.summary.xp, 45);
    assert.equal(afterFirst.body.data.summary.coins, 10);
    assert.equal(afterFirst.body.data.summary.achievementsUnlocked, 1);

    // Reopen and complete again -> NO duplicate XP!
    await request(app).post(`/api/tasks/${tid}/reopen`).set('Authorization', `Bearer ${token}`);
    await request(app).post(`/api/tasks/${tid}/complete`).set('Authorization', `Bearer ${token}`);

    const afterSecond = await request(app).get('/api/rewards').set('Authorization', `Bearer ${token}`);
    assert.equal(afterSecond.body.data.summary.xp, 45);
    assert.equal(afterSecond.body.data.summary.coins, 10);
  });

  it('awards coins on goal completion and supports atomic concurrent reward redemptions', async () => {
    const token = await register();

    // Create & complete a goal -> 100 coins (goal) + 100 coins (goal_achiever achievement) = 200 coins
    const g = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Ship MVP' });
    const gid = g.body.data.goal.id;
    await request(app)
      .patch(`/api/goals/${gid}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed' });

    const rw = await request(app).get('/api/rewards').set('Authorization', `Bearer ${token}`);
    assert.equal(rw.body.data.summary.coins, 200);

    // Create a custom reward costing 150 coins (only affordable once!)
    const itemRes = await request(app)
      .post('/api/rewards/shop')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Movie Night', coinCost: 150, description: 'Watch a film guilt-free' });
    assert.equal(itemRes.status, 201);
    const rid = itemRes.body.data.reward.id;

    // Fire 2 concurrent redemption requests!
    const [r1, r2] = await Promise.all([
      request(app).post(`/api/rewards/shop/${rid}/redeem`).set('Authorization', `Bearer ${token}`),
      request(app).post(`/api/rewards/shop/${rid}/redeem`).set('Authorization', `Bearer ${token}`),
    ]);

    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [200, 400]);

    const after = await request(app).get('/api/rewards').set('Authorization', `Bearer ${token}`);
    assert.equal(after.body.data.summary.coins, 50); // Never negative!
    assert.equal(after.body.data.shopItems[0].redemptionCount, 1);
  });

  it('prevents duplicate XP for habit check-in/uncheck/recheck on the same day', async () => {
    const token = await register();
    const h = await request(app)
      .post('/api/habits')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Read 30 minutes', frequency: 'daily' });
    const hid = h.body.data.habit.id;

    const dk = '2026-12-19';
    await request(app).post(`/api/habits/${hid}/toggle`).set('Authorization', `Bearer ${token}`).send({ dateKey: dk });
    await request(app).post(`/api/habits/${hid}/toggle`).set('Authorization', `Bearer ${token}`).send({ dateKey: dk });
    await request(app).post(`/api/habits/${hid}/toggle`).set('Authorization', `Bearer ${token}`).send({ dateKey: dk });

    const rw = await request(app).get('/api/rewards').set('Authorization', `Bearer ${token}`);
    assert.equal(rw.body.data.summary.xp, 15);
  });

  it('updates configurable reward rates and enforces multi-user isolation', async () => {
    const tokenA = await register('ra@chronova.app');
    const tokenB = await register('rb@chronova.app');

    const rateRes = await request(app)
      .patch('/api/rewards/rates')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ normalTaskXp: 25 });
    assert.equal(rateRes.status, 200);
    assert.equal(rateRes.body.data.rewardRates.normalTaskXp, 25);

    const item = await request(app)
      .post('/api/rewards/shop')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Specialty Coffee', coinCost: 20 });
    const rid = item.body.data.reward.id;

    const attack = await request(app)
      .delete(`/api/rewards/shop/${rid}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(attack.status, 404);
  });
});
