process.env.NODE_ENV = 'test';

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

let mongod;
let app;

function dateKeyOffset(daysOffset = 0) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

describe('CHRONOVA Phase 2 — Tasks, Goals, Projects & Habits Tests', () => {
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

  async function register(email = 'phase2@chronova.app', name = 'Phase Two') {
    const res = await request(app).post('/api/auth/register').send({
      name,
      email,
      password: 'Password123',
    });
    return res.body.data.accessToken;
  }

  it('creates tasks, manages subtasks, updates completion %, and enforces dependencies', async () => {
    const token = await register();

    // Prerequisite task
    const prereqRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Design API schema',
        priority: 'high',
        deadline: new Date(Date.now() + 86400000).toISOString(),
        estimatedMinutes: 120,
      });
    assert.equal(prereqRes.status, 201);
    const prereqId = prereqRes.body.data.task.id;

    // Dependent task
    const depRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Implement REST endpoints',
        priority: 'urgent',
        deadline: new Date(Date.now() + 2 * 86400000).toISOString(),
        dependencies: [prereqId],
      });
    assert.equal(depRes.status, 201);
    const depId = depRes.body.data.task.id;

    // Cannot complete dependent task before prerequisite
    const blocked = await request(app)
      .post(`/api/tasks/${depId}/complete`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(blocked.status, 409);
    assert.equal(blocked.body.code, 'DEPENDENCIES_INCOMPLETE');

    // Add 2 subtasks and complete 1 -> 50%
    const s1 = await request(app)
      .post(`/api/tasks/${depId}/subtasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Build controllers' });
    assert.equal(s1.status, 201);
    const s2 = await request(app)
      .post(`/api/tasks/${depId}/subtasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Write validators' });
    const subId = s2.body.data.task.subtasks[0]._id;

    const subToggle = await request(app)
      .patch(`/api/tasks/${depId}/subtasks/${subId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isCompleted: true });
    assert.equal(subToggle.status, 200);
    assert.equal(subToggle.body.data.task.completionPercentage, 50);

    // Complete prerequisite, then dependent succeeds
    const donePrereq = await request(app)
      .post(`/api/tasks/${prereqId}/complete`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(donePrereq.status, 200);

    const doneDep = await request(app)
      .post(`/api/tasks/${depId}/complete`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(doneDep.status, 200);
    assert.equal(doneDep.body.data.task.status, 'completed');
    assert.equal(doneDep.body.data.task.completionPercentage, 100);
  });

  it('recalculates Goal and Project progress automatically from milestones and linked tasks', async () => {
    const token = await register();

    const goalRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Master MERN Stack',
        targetDate: new Date(Date.now() + 60 * 86400000).toISOString(),
        milestones: [{ title: 'Complete Node API' }],
      });
    assert.equal(goalRes.status, 201);
    const goalId = goalRes.body.data.goal.id;
    const milestoneId = goalRes.body.data.goal.milestones[0]._id;

    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'CHRONOVA Build', goalId, color: '#7C3AED' });
    assert.equal(projRes.status, 201);
    const projectId = projRes.body.data.project.id;

    // Task linked to both goal and project
    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Ship Phase 2 UI',
        goalId,
        projectId,
        estimatedMinutes: 180,
      });
    const taskId = taskRes.body.data.task.id;

    // Complete task -> project 100%, goal 50% (1 task + 1 pending milestone)
    await request(app)
      .post(`/api/tasks/${taskId}/complete`)
      .set('Authorization', `Bearer ${token}`);

    const projectsAfter = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(projectsAfter.body.data.projects[0].completionPercentage, 100);

    const goalsMid = await request(app)
      .get('/api/goals')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(goalsMid.body.data.goals[0].completionPercentage, 50);

    // Complete milestone -> goal 100%
    const msDone = await request(app)
      .patch(`/api/goals/${goalId}/milestones/${milestoneId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isCompleted: true });
    assert.equal(msDone.status, 200);
    assert.equal(msDone.body.data.goal.completionPercentage, 100);
  });

  it('tracks daily habits, computes consecutive streaks, and updates dashboard score', async () => {
    const token = await register();

    const habitRes = await request(app)
      .post('/api/habits')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Solve 2 LeetCode questions', frequency: 'daily', targetPerDay: 2, unit: 'problems' });
    assert.equal(habitRes.status, 201);
    const habitId = habitRes.body.data.habit.id;

    // Complete yesterday and today -> streak = 2
    await request(app)
      .post(`/api/habits/${habitId}/toggle`)
      .set('Authorization', `Bearer ${token}`)
      .send({ dateKey: dateKeyOffset(-1) });
    const todayRes = await request(app)
      .post(`/api/habits/${habitId}/toggle`)
      .set('Authorization', `Bearer ${token}`)
      .send({ dateKey: dateKeyOffset(0) });

    assert.equal(todayRes.status, 200);
    assert.equal(todayRes.body.data.completed, true);
    assert.equal(todayRes.body.data.habit.currentStreak, 2);
    assert.equal(todayRes.body.data.habit.longestStreak, 2);

    // Dashboard overview reflects real habit completion & non-null score
    const dash = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(dash.status, 200);
    assert.equal(dash.body.data.meta.hasAnyData, true);
    assert.equal(dash.body.data.productivity.components.habits.completed, 1);
    assert.equal(dash.body.data.productivity.components.habits.total, 1);
    assert.equal(dash.body.data.productivity.components.habits.percentage, 100);
  });

  it('enforces multi-user isolation across tasks, goals, projects, and habits', async () => {
    const tokenA = await register('usera2@chronova.app', 'User A');
    const tokenB = await register('userb2@chronova.app', 'User B');

    const t = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Private Task' });
    const g = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Private Goal' });
    const p = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Private Project' });
    const h = await request(app)
      .post('/api/habits')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Private Habit' });

    assert.equal(
      (await request(app).delete(`/api/tasks/${t.body.data.task.id}`).set('Authorization', `Bearer ${tokenB}`)).status,
      404
    );
    assert.equal(
      (await request(app).delete(`/api/goals/${g.body.data.goal.id}`).set('Authorization', `Bearer ${tokenB}`)).status,
      404
    );
    assert.equal(
      (await request(app).delete(`/api/projects/${p.body.data.project.id}`).set('Authorization', `Bearer ${tokenB}`)).status,
      404
    );
    assert.equal(
      (await request(app).delete(`/api/habits/${h.body.data.habit.id}`).set('Authorization', `Bearer ${tokenB}`)).status,
      404
    );
  });
});
