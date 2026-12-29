process.env.NODE_ENV = 'test';

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { AIRecommendation } from '../src/models/AIRecommendation.js';

let mongod;
let app;

describe('CHRONOVA Phase 5 — AI Assistant & Notification Scheduler Tests', () => {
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

  async function register(email = 'phase5@chronova.app') {
    const res = await request(app).post('/api/auth/register').send({
      name: 'AI User',
      email,
      password: 'Password123',
    });
    return { token: res.body.data.accessToken, userId: res.body.data.user.id };
  }

  it('detects 2-hour daily overload accurately from real tasks and refuses fabricated AI when unconfigured', async () => {
    const { token } = await register();
    const soon = new Date(Date.now() + 2 * 3600000).toISOString();

    // Default target is 8h (480m). Add 10h (600m) of work due today -> 2h (120m) overload!
    await request(app).post('/api/tasks').set('Authorization', `Bearer ${token}`).send({
      title: 'Project development',
      estimatedMinutes: 240,
      deadline: soon,
    });
    await request(app).post('/api/tasks').set('Authorization', `Bearer ${token}`).send({
      title: 'LeetCode',
      estimatedMinutes: 120,
      deadline: soon,
    });
    await request(app).post('/api/tasks').set('Authorization', `Bearer ${token}`).send({
      title: 'Aptitude',
      estimatedMinutes: 120,
      deadline: soon,
    });
    await request(app).post('/api/tasks').set('Authorization', `Bearer ${token}`).send({
      title: 'Soft skills',
      estimatedMinutes: 120,
      deadline: soon,
    });

    const statusRes = await request(app)
      .get('/api/assistant/status')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.ai.configured, false);
    assert.equal(statusRes.body.data.context.availableDailyMinutes, 480);
    assert.equal(statusRes.body.data.context.scheduledTodayMinutes, 600);
    assert.equal(statusRes.body.data.context.overloadMinutes, 120);
    assert.equal(statusRes.body.data.context.isOverloaded, true);

    // Must return 503 AI_NOT_CONFIGURED instead of fabricating fake AI text
    const genRes = await request(app)
      .post('/api/assistant/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'overload_resolution' });
    assert.equal(genRes.status, 503);
    assert.equal(genRes.body.code, 'AI_NOT_CONFIGURED');
  });

  it('supports Apply / Edit / Reject workflow on AIRecommendations without silent mutations', async () => {
    const { token, userId } = await register();
    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Prepare presentation', priority: 'low' });
    const tid = taskRes.body.data.task.id;

    const rec = await AIRecommendation.create({
      userId,
      type: 'prioritization',
      status: 'proposed',
      suggestedPlan: { summary: 'Raise priority' },
    });

    const editRes = await request(app)
      .patch(`/api/assistant/recommendations/${rec._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ suggestedPlan: { summary: 'Edited plan' }, rationale: 'Custom note' });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.body.data.recommendation.status, 'edited');

    const applyRes = await request(app)
      .post(`/api/assistant/recommendations/${rec._id}/apply`)
      .set('Authorization', `Bearer ${token}`)
      .send({ changes: [{ taskId: tid, priority: 'high' }] });
    assert.equal(applyRes.status, 200);
    assert.equal(applyRes.body.data.appliedTaskIds.length, 1);

    const updatedTask = await request(app)
      .get(`/api/tasks/${tid}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(updatedTask.body.data.task.priority, 'high');
  });

  it('scans reminders deduplicated per day and supports read/delete + user isolation', async () => {
    const { token: tokenA } = await register('n1@chronova.app');
    const { token: tokenB } = await register('n2@chronova.app');

    // Create 1 overdue task and 1 task due in 3 hours
    await request(app).post('/api/tasks').set('Authorization', `Bearer ${tokenA}`).send({
      title: 'Overdue report',
      deadline: new Date(Date.now() - 3600000).toISOString(),
    });
    await request(app).post('/api/tasks').set('Authorization', `Bearer ${tokenA}`).send({
      title: 'Urgent submission',
      deadline: new Date(Date.now() + 3 * 3600000).toISOString(),
    });

    const scan1 = await request(app).post('/api/notifications/scan').set('Authorization', `Bearer ${tokenA}`);
    assert.equal(scan1.status, 200);
    assert.equal(scan1.body.data.scan.createdCount, 2);
    assert.equal(scan1.body.data.unreadCount, 2);

    // Repeat scan same day -> deduplicated (0 new)
    const scan2 = await request(app).post('/api/notifications/scan').set('Authorization', `Bearer ${tokenA}`);
    assert.equal(scan2.body.data.scan.createdCount, 0);

    // User B cannot see or delete User A's notifications
    const nid = scan1.body.data.notifications[0].id;
    const hack = await request(app).delete(`/api/notifications/${nid}`).set('Authorization', `Bearer ${tokenB}`);
    assert.equal(hack.status, 404);

    // Mark all read
    const readAll = await request(app).post('/api/notifications/read-all').set('Authorization', `Bearer ${tokenA}`);
    assert.equal(readAll.status, 200);
    assert.equal(readAll.body.data.unreadCount, 0);
  });
});
