import { FocusSession } from '../models/FocusSession.js';
import { Task } from '../models/Task.js';
import { ApiError } from '../utils/ApiError.js';
import { recalculateGoalProgress, recalculateProjectProgress } from './progressHelper.js';
import { evaluateAchievements } from './rewardService.js';

/**
 * Pure server-side elapsed calculation based strictly on timestamps.
 * Never depends on frontend intervals.
 */
export function computeElapsedSeconds(session, now = new Date()) {
  if (!session) return 0;
  if (session.status === 'completed' || session.status === 'cancelled') {
    return session.durationSeconds || 0;
  }
  const startMs = new Date(session.startedAt).getTime();
  const effectiveEndMs =
    session.status === 'paused' && session.pausedAt
      ? new Date(session.pausedAt).getTime()
      : now.getTime();
  const totalPausedMs = session.totalPausedMs || 0;
  const elapsedMs = Math.max(0, effectiveEndMs - startMs - totalPausedMs);
  return Math.floor(elapsedMs / 1000);
}

async function applyTaskMinutesDelta(userId, taskId, deltaMinutes) {
  if (!taskId || !deltaMinutes) return;
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) return;
  task.actualMinutes = Math.max(0, Math.round((task.actualMinutes || 0) + deltaMinutes));
  await task.save();
  await Promise.all([
    recalculateProjectProgress(userId, task.projectId),
    recalculateGoalProgress(userId, task.goalId),
  ]);
}

function serializeSession(doc) {
  const obj = doc.toJSON ? doc.toJSON() : { ...doc, id: doc._id?.toString() };
  if (obj.status === 'running' || obj.status === 'paused') {
    obj.elapsedSeconds = computeElapsedSeconds(obj);
  } else {
    obj.elapsedSeconds = obj.durationSeconds || 0;
  }
  return obj;
}

export async function getFocusOverview(user) {
  const userId = user._id;
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);

  const [active, todaySessions, recentSessions] = await Promise.all([
    FocusSession.findOne({ userId, status: { $in: ['running', 'paused'] } })
      .populate('taskId', 'title priority status')
      .populate('categoryId', 'name color')
      .sort({ startedAt: -1 }),
    FocusSession.find({
      userId,
      status: 'completed',
      startedAt: { $gte: todayStart, $lte: todayEnd },
    })
      .populate('taskId', 'title')
      .populate('categoryId', 'name color')
      .sort({ startedAt: -1 }),
    FocusSession.find({ userId, status: 'completed' })
      .populate('taskId', 'title')
      .populate('categoryId', 'name color')
      .sort({ startedAt: -1 })
      .limit(30),
  ]);

  const todaySeconds = todaySessions.reduce((sum, s) => sum + (s.durationSeconds || 0), 0);
  const todayMinutes = Math.round(todaySeconds / 60);
  const targetMinutes = user.preferences?.dailyFocusTargetMinutes || 480;

  return {
    activeSession: active ? serializeSession(active) : null,
    today: {
      focusedSeconds: todaySeconds,
      focusedMinutes: todayMinutes,
      targetMinutes,
      remainingMinutes: Math.max(0, targetMinutes - todayMinutes),
      progressPercentage: targetMinutes > 0 ? Math.min(100, Math.round((todayMinutes / targetMinutes) * 100)) : 0,
      sessionCount: todaySessions.length,
    },
    recentSessions: recentSessions.map(serializeSession),
  };
}

export async function startSession(userId, payload = {}) {
  const existing = await FocusSession.findOne({ userId, status: { $in: ['running', 'paused'] } });
  if (existing) {
    throw new ApiError(
      409,
      'You already have an active focus session. Finish or cancel it before starting a new one.',
      { activeSessionId: existing._id.toString() },
      'SESSION_ALREADY_ACTIVE'
    );
  }

  let resolvedCategoryId = payload.categoryId || null;
  if (payload.taskId) {
    const task = await Task.findOne({ _id: payload.taskId, userId }).select('categoryId');
    if (!task) throw new ApiError(404, 'Linked task not found', null, 'NOT_FOUND');
    if (!resolvedCategoryId && task.categoryId) resolvedCategoryId = task.categoryId;
  }

  const session = await FocusSession.create({
    userId,
    taskId: payload.taskId || null,
    categoryId: resolvedCategoryId,
    label: payload.label || '',
    notes: payload.notes || '',
    status: 'running',
    startedAt: new Date(),
    totalPausedMs: 0,
  });

  const populated = await FocusSession.findById(session._id)
    .populate('taskId', 'title priority status')
    .populate('categoryId', 'name color');
  return serializeSession(populated);
}

export async function pauseSession(userId, sessionId) {
  const session = await FocusSession.findOne({ _id: sessionId, userId });
  if (!session) throw new ApiError(404, 'Focus session not found', null, 'NOT_FOUND');
  if (session.status !== 'running') {
    throw new ApiError(400, 'Only a running session can be paused', null, 'INVALID_STATE');
  }
  session.status = 'paused';
  session.pausedAt = new Date();
  await session.save();
  const populated = await FocusSession.findById(session._id)
    .populate('taskId', 'title priority status')
    .populate('categoryId', 'name color');
  return serializeSession(populated);
}

export async function resumeSession(userId, sessionId) {
  const session = await FocusSession.findOne({ _id: sessionId, userId });
  if (!session) throw new ApiError(404, 'Focus session not found', null, 'NOT_FOUND');
  if (session.status !== 'paused') {
    throw new ApiError(400, 'Only a paused session can be resumed', null, 'INVALID_STATE');
  }
  const now = new Date();
  if (session.pausedAt) {
    session.totalPausedMs = (session.totalPausedMs || 0) + Math.max(0, now.getTime() - new Date(session.pausedAt).getTime());
  }
  session.pausedAt = null;
  session.status = 'running';
  await session.save();
  const populated = await FocusSession.findById(session._id)
    .populate('taskId', 'title priority status')
    .populate('categoryId', 'name color');
  return serializeSession(populated);
}

export async function finishSession(userId, sessionId, payload = {}) {
  const session = await FocusSession.findOne({ _id: sessionId, userId });
  if (!session) throw new ApiError(404, 'Focus session not found', null, 'NOT_FOUND');
  if (session.status === 'completed' || session.status === 'cancelled') {
    throw new ApiError(400, 'Session is already closed', null, 'INVALID_STATE');
  }

  const now = new Date();
  const elapsedSeconds = computeElapsedSeconds(session, now);

  if (payload.notes !== undefined) session.notes = payload.notes;
  if (payload.label !== undefined) session.label = payload.label;
  if (payload.taskId !== undefined) session.taskId = payload.taskId || null;
  if (payload.categoryId !== undefined) session.categoryId = payload.categoryId || null;

  if (session.taskId && !session.categoryId) {
    const task = await Task.findOne({ _id: session.taskId, userId }).select('categoryId');
    if (task?.categoryId) session.categoryId = task.categoryId;
  }

  session.status = 'completed';
  session.endedAt = now;
  session.pausedAt = null;
  session.durationSeconds = Math.max(1, elapsedSeconds);
  session.needsAssignment = !session.taskId && !session.categoryId;
  await session.save();

  if (session.taskId) {
    await applyTaskMinutesDelta(userId, session.taskId, session.durationSeconds / 60);
  }
  await evaluateAchievements(userId);

  const populated = await FocusSession.findById(session._id)
    .populate('taskId', 'title priority status')
    .populate('categoryId', 'name color');
  return serializeSession(populated);
}

export async function cancelSession(userId, sessionId) {
  const session = await FocusSession.findOne({ _id: sessionId, userId });
  if (!session) throw new ApiError(404, 'Focus session not found', null, 'NOT_FOUND');
  session.status = 'cancelled';
  session.endedAt = new Date();
  session.pausedAt = null;
  await session.save();
  return serializeSession(session);
}

export async function assignSession(userId, sessionId, { taskId, categoryId, label }) {
  const session = await FocusSession.findOne({ _id: sessionId, userId });
  if (!session) throw new ApiError(404, 'Focus session not found', null, 'NOT_FOUND');

  const prevTaskId = session.taskId;
  const durationMins = (session.durationSeconds || 0) / 60;

  let nextTaskId = taskId !== undefined ? taskId || null : session.taskId;
  let nextCategoryId = categoryId !== undefined ? categoryId || null : session.categoryId;

  if (nextTaskId) {
    const task = await Task.findOne({ _id: nextTaskId, userId }).select('categoryId');
    if (!task) throw new ApiError(404, 'Task not found', null, 'NOT_FOUND');
    if (!nextCategoryId && task.categoryId) nextCategoryId = task.categoryId;
  }

  session.taskId = nextTaskId;
  session.categoryId = nextCategoryId;
  if (label !== undefined) session.label = label;
  session.needsAssignment = !nextTaskId && !nextCategoryId;
  await session.save();

  if (session.status === 'completed' && prevTaskId?.toString() !== nextTaskId?.toString()) {
    if (prevTaskId) await applyTaskMinutesDelta(userId, prevTaskId, -durationMins);
    if (nextTaskId) await applyTaskMinutesDelta(userId, nextTaskId, durationMins);
  }

  const populated = await FocusSession.findById(session._id)
    .populate('taskId', 'title priority status')
    .populate('categoryId', 'name color');
  return serializeSession(populated);
}

export async function createManualEntry(userId, { taskId, categoryId, label, notes, startedAt, durationMinutes }) {
  const start = new Date(startedAt);
  if (Number.isNaN(start.getTime())) {
    throw new ApiError(400, 'Invalid start date/time', null, 'INVALID_DATE');
  }
  const end = new Date(start.getTime() + durationMinutes * 60000);
  if (start.getTime() > Date.now() + 5 * 60000) {
    throw new ApiError(400, 'Manual focus entry cannot start in the future', null, 'FUTURE_DATE');
  }

  let resolvedCategoryId = categoryId || null;
  if (taskId) {
    const task = await Task.findOne({ _id: taskId, userId }).select('categoryId');
    if (!task) throw new ApiError(404, 'Task not found', null, 'NOT_FOUND');
    if (!resolvedCategoryId && task.categoryId) resolvedCategoryId = task.categoryId;
  }

  const durationSeconds = Math.round(durationMinutes * 60);
  const session = await FocusSession.create({
    userId,
    taskId: taskId || null,
    categoryId: resolvedCategoryId,
    label: label || '',
    notes: notes || '',
    status: 'completed',
    startedAt: start,
    endedAt: end,
    durationSeconds,
    isManual: true,
    needsAssignment: !taskId && !resolvedCategoryId,
  });

  if (taskId) {
    await applyTaskMinutesDelta(userId, taskId, durationMinutes);
  }
  await evaluateAchievements(userId);

  const populated = await FocusSession.findById(session._id)
    .populate('taskId', 'title priority status')
    .populate('categoryId', 'name color');
  return serializeSession(populated);
}

export async function deleteSession(userId, sessionId) {
  const session = await FocusSession.findOneAndDelete({ _id: sessionId, userId });
  if (!session) throw new ApiError(404, 'Focus session not found', null, 'NOT_FOUND');
  if (session.status === 'completed' && session.taskId && session.durationSeconds > 0) {
    await applyTaskMinutesDelta(userId, session.taskId, -(session.durationSeconds / 60));
  }
  return session;
}
