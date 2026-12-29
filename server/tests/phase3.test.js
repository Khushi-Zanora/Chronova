process.env.NODE_ENV = 'test';

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { computeElapsedSeconds } from '../src/services/focusService.js';

let mongod;
let app;

describe('CHRONOVA Phase 3 — Timestamp Timer Unit Tests', () => {
  it('computes elapsed seconds accurately across pauses without frontend intervals', () => {
    const start = new Date('2026-12-19T10:00:00.000Z');
    const now = new Date('2026-12-19T10:30:00.000Z'); // 30m later
    const running = { status: 'running', startedAt: start, totalPausedMs: 5 * 60 * 1000 };
    assert.equal(computeElapsedSeconds(running, now), 25 * 60);

    const paused = {
      status: 'paused',
      startedAt: start,
      pausedAt: new Date('2026-12-19T10:20:00.000Z'),
      totalPausedMs: 5 * 60 * 1000,
    };
    assert.equal(computeElapsedSeconds(paused, now), 15 * 60);
  });
});

describe('CHRONOVA Phase 3 — Focus, Calendar, Analytics & CSV Tests', () => {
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

  async function register(email = 'phase3@chronova.app') {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Focus User',
      email,
      password: 'Password123',
    });
    return res.body.data.accessToken;
  }

  it('runs start -> pause -> resume -> finish lifecycle and flags unassigned sessions', async () => {
    const token = await register();

    const startRes = await request(app)
      .post('/api/focus/start')
      .set('Authorization', `Bearer ${token}`)
      .send({ label: 'Deep coding' });
    assert.equal(startRes.status, 201);
    const sid = startRes.body.data.session.id;

    // Cannot start a second overlapping session
    const dup = await request(app)
      .post('/api/focus/start')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    assert.equal(dup.status, 409);

    const pauseRes = await request(app)
      .post(`/api/focus/${sid}/pause`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(pauseRes.status, 200);
    assert.equal(pauseRes.body.data.session.status, 'paused');

    const resumeRes = await request(app)
      .post(`/api/focus/${sid}/resume`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(resumeRes.status, 200);
    assert.equal(resumeRes.body.data.session.status, 'running');

    const finishRes = await request(app)
      .post(`/api/focus/${sid}/finish`)
      .set('Authorization', `Bearer ${token}`)
      .send({ notes: 'Completed auth middleware' });
    assert.equal(finishRes.status, 200);
    assert.equal(finishRes.body.data.session.status, 'completed');
    assert.equal(finishRes.body.data.session.needsAssignment, true);

    // Assign to task post-session
    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Auth middleware' });
    const assignRes = await request(app)
      .patch(`/api/focus/${sid}/assign`)
      .set('Authorization', `Bearer ${token}`)
      .send({ taskId: taskRes.body.data.task.id });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.body.data.session.needsAssignment, false);
  });

  it('logs manual focus entry, updates task actualMinutes, and rejects future dates', async () => {
    const token = await register();
    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Write docs', estimatedMinutes: 120 });
    const taskId = taskRes.body.data.task.id;

    const future = await request(app)
      .post('/api/focus/manual')
      .set('Authorization', `Bearer ${token}`)
      .send({
        taskId,
        startedAt: new Date(Date.now() + 86400000).toISOString(),
        durationMinutes: 60,
      });
    assert.equal(future.status, 400);

    const manual = await request(app)
      .post('/api/focus/manual')
      .set('Authorization', `Bearer ${token}`)
      .send({
        taskId,
        startedAt: new Date(Date.now() - 2 * 3600000).toISOString(),
        durationMinutes: 90,
        notes: 'Drafted API docs',
      });
    assert.equal(manual.status, 201);

    const updatedTask = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(updatedTask.body.data.task.actualMinutes, 90);
  });

  it('serves real calendar events, timeline, analytics, and CSV export', async () => {
    const token = await register();
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 86400000);

    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Deploy staging', priority: 'high', deadline: tomorrow.toISOString() });

    await request(app)
      .post('/api/focus/manual')
      .set('Authorization', `Bearer ${token}`)
      .send({
        taskId: taskRes.body.data.task.id,
        startedAt: new Date(now.getTime() - 3600000).toISOString(),
        durationMinutes: 60,
      });

    const cal = await request(app)
      .get('/api/calendar')
      .set('Authorization', `Bearer ${token}`)
      .query({
        startDate: new Date(now.getTime() - 7 * 86400000).toISOString(),
        endDate: new Date(now.getTime() + 7 * 86400000).toISOString(),
      });
    assert.equal(cal.status, 200);
    assert.ok(cal.body.data.events.length >= 2);
    assert.ok(cal.body.data.timeline.length >= 1);

    const analytics = await request(app)
      .get('/api/analytics')
      .set('Authorization', `Bearer ${token}`)
      .query({ range: '7d' });
    assert.equal(analytics.status, 200);
    assert.equal(analytics.body.data.summary.totalFocusMinutes, 60);
    assert.equal(analytics.body.data.summary.totalTasks, 1);

    const csvRes = await request(app)
      .get('/api/analytics/export')
      .set('Authorization', `Bearer ${token}`)
      .query({ type: 'focus' });
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.match(csvRes.text, /Duration \(min\)/);
    assert.match(csvRes.text, /60/);
  });

  it('isolates focus sessions across users', async () => {
    const tokenA = await register('f1@chronova.app');
    const tokenB = await register('f2@chronova.app');
    const started = await request(app)
      .post('/api/focus/start')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({});
    const sid = started.body.data.session.id;

    const hackAttempt = await request(app)
      .post(`/api/focus/${sid}/finish`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({});
    assert.equal(hackAttempt.status, 404);
  });
});
