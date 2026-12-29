import { Task } from '../models/Task.js';
import { ApiError } from '../utils/ApiError.js';
import { recalculateGoalProgress, recalculateProjectProgress } from './progressHelper.js';
import { awardTaskCompletion } from './rewardService.js';

const PRIORITY_RANK = { urgent: 4, high: 3, medium: 2, low: 1 };

function computeCompletionFromSubtasks(subtasks = []) {
  if (!subtasks || subtasks.length === 0) return null;
  const done = subtasks.filter((s) => s.isCompleted).length;
  return Math.round((done / subtasks.length) * 100);
}

async function assertDependenciesCompleted(userId, dependencyIds = [], excludeTaskId = null) {
  if (!dependencyIds || dependencyIds.length === 0) return;
  const filtered = excludeTaskId
    ? dependencyIds.filter((id) => id.toString() !== excludeTaskId.toString())
    : dependencyIds;
  if (filtered.length === 0) return;

  const blockers = await Task.find({
    userId,
    _id: { $in: filtered },
    status: { $ne: 'completed' },
  })
    .select('title status')
    .lean();

  if (blockers.length > 0) {
    throw new ApiError(
      409,
      `Complete prerequisite tasks first: ${blockers.map((b) => b.title).join(', ')}`,
      { blockers },
      'DEPENDENCIES_INCOMPLETE'
    );
  }
}

function formatTaskDates(payload) {
  const data = { ...payload };
  for (const field of ['startDate', 'deadline']) {
    if (field in data) {
      data[field] = data[field] ? new Date(data[field]) : null;
    }
  }
  if (data.recurrence && 'endDate' in data.recurrence) {
    data.recurrence.endDate = data.recurrence.endDate ? new Date(data.recurrence.endDate) : null;
  }
  if (data.reminder && 'customAt' in data.reminder) {
    data.reminder.customAt = data.reminder.customAt ? new Date(data.reminder.customAt) : null;
  }
  return data;
}

export async function listTasks(userId, query = {}) {
  const filter = { userId };

  if (query.status && query.status !== 'all') {
    if (query.status === 'overdue') {
      filter.status = { $in: ['todo', 'in_progress'] };
      filter.deadline = { $lt: new Date() };
    } else {
      filter.status = query.status;
    }
  }
  if (query.priority && query.priority !== 'all') filter.priority = query.priority;
  if (query.taskType && query.taskType !== 'all') filter.taskType = query.taskType;
  if (query.categoryId && query.categoryId !== 'all') filter.categoryId = query.categoryId;
  if (query.goalId && query.goalId !== 'all') filter.goalId = query.goalId;
  if (query.projectId && query.projectId !== 'all') filter.projectId = query.projectId;
  if (query.search?.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { description: { $regex: escaped, $options: 'i' } },
    ];
  }

  const tasks = await Task.find(filter)
    .populate('categoryId', 'name color icon')
    .populate('goalId', 'title')
    .populate('projectId', 'title color')
    .populate('dependencies', 'title status');

  const sortBy = query.sortBy || 'deadline';
  const dir = query.sortDir === 'desc' ? -1 : 1;

  tasks.sort((a, b) => {
    if (sortBy === 'priority') {
      return (PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]) * (query.sortDir === 'asc' ? -1 : 1);
    }
    if (sortBy === 'completion') {
      return (a.completionPercentage - b.completionPercentage) * dir;
    }
    if (sortBy === 'category') {
      const catA = a.categoryId?.name || 'zzz';
      const catB = b.categoryId?.name || 'zzz';
      return catA.localeCompare(catB) * dir;
    }
    if (sortBy === 'createdAt' || sortBy === 'updatedAt') {
      return (new Date(b[sortBy]).getTime() - new Date(a[sortBy]).getTime()) * (query.sortDir === 'asc' ? -1 : 1);
    }
    // Default: nearest deadline first, tasks without deadline last
    if (!a.deadline && !b.deadline) return new Date(b.createdAt) - new Date(a.createdAt);
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    return (new Date(a.deadline).getTime() - new Date(b.deadline).getTime()) * dir;
  });

  return tasks;
}

export async function getTaskById(userId, taskId) {
  const task = await Task.findOne({ _id: taskId, userId })
    .populate('categoryId', 'name color icon')
    .populate('goalId', 'title')
    .populate('projectId', 'title color')
    .populate('dependencies', 'title status');
  if (!task) throw new ApiError(404, 'Task not found', null, 'NOT_FOUND');
  return task;
}

export async function createTask(userId, payload) {
  const data = formatTaskDates(payload);

  if (data.status === 'completed') {
    await assertDependenciesCompleted(userId, data.dependencies);
    data.completedAt = new Date();
    data.completionPercentage = 100;
  } else {
    const subPct = computeCompletionFromSubtasks(data.subtasks);
    if (data.completionPercentage === undefined) {
      data.completionPercentage = subPct ?? 0;
    }
  }

  const task = await Task.create({ ...data, userId });
  await Promise.all([
    recalculateProjectProgress(userId, task.projectId),
    recalculateGoalProgress(userId, task.goalId),
  ]);
  if (task.status === 'completed') {
    await awardTaskCompletion(userId, task);
  }
  return getTaskById(userId, task._id);
}

export async function updateTask(userId, taskId, payload) {
  const existing = await Task.findOne({ _id: taskId, userId });
  if (!existing) throw new ApiError(404, 'Task not found', null, 'NOT_FOUND');

  const prevProjectId = existing.projectId;
  const prevGoalId = existing.goalId;

  const data = formatTaskDates(payload);

  // Prevent self-dependency
  if (data.dependencies) {
    data.dependencies = data.dependencies.filter((id) => id.toString() !== taskId.toString());
  }

  const justCompleted = data.status === 'completed' && existing.status !== 'completed';
  if (justCompleted) {
    const depsToCheck = data.dependencies ?? existing.dependencies;
    await assertDependenciesCompleted(userId, depsToCheck, taskId);
    data.completedAt = new Date();
    data.completionPercentage = 100;
  } else if (data.status && data.status !== 'completed' && existing.status === 'completed') {
    data.completedAt = null;
    if (data.completionPercentage === undefined) {
      const subPct = computeCompletionFromSubtasks(data.subtasks ?? existing.subtasks);
      data.completionPercentage = subPct ?? (data.status === 'in_progress' ? 25 : 0);
    }
  }

  Object.assign(existing, data);
  await existing.save();

  const tasksToRecalc = [];
  if (prevProjectId) tasksToRecalc.push(recalculateProjectProgress(userId, prevProjectId));
  if (existing.projectId && existing.projectId.toString() !== prevProjectId?.toString()) {
    tasksToRecalc.push(recalculateProjectProgress(userId, existing.projectId));
  }
  if (prevGoalId) tasksToRecalc.push(recalculateGoalProgress(userId, prevGoalId));
  if (existing.goalId && existing.goalId.toString() !== prevGoalId?.toString()) {
    tasksToRecalc.push(recalculateGoalProgress(userId, existing.goalId));
  }
  await Promise.all(tasksToRecalc);

  if (justCompleted) {
    await awardTaskCompletion(userId, existing);
  }

  return getTaskById(userId, existing._id);
}

export async function completeTask(userId, taskId) {
  return updateTask(userId, taskId, { status: 'completed', completionPercentage: 100 });
}

export async function reopenTask(userId, taskId) {
  return updateTask(userId, taskId, { status: 'todo' });
}

export async function deleteTask(userId, taskId) {
  const deleted = await Task.findOneAndDelete({ _id: taskId, userId });
  if (!deleted) throw new ApiError(404, 'Task not found', null, 'NOT_FOUND');

  // Remove deleted task from other tasks' dependencies
  await Task.updateMany({ userId, dependencies: taskId }, { $pull: { dependencies: taskId } });
  await Promise.all([
    recalculateProjectProgress(userId, deleted.projectId),
    recalculateGoalProgress(userId, deleted.goalId),
  ]);
  return deleted;
}

export async function addSubtask(userId, taskId, { title }) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw new ApiError(404, 'Task not found', null, 'NOT_FOUND');
  task.subtasks.push({ title, isCompleted: false });
  if (task.status !== 'completed') {
    task.completionPercentage = computeCompletionFromSubtasks(task.subtasks) ?? 0;
  }
  await task.save();
  await Promise.all([
    recalculateProjectProgress(userId, task.projectId),
    recalculateGoalProgress(userId, task.goalId),
  ]);
  return getTaskById(userId, task._id);
}

export async function updateSubtask(userId, taskId, subtaskId, payload) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw new ApiError(404, 'Task not found', null, 'NOT_FOUND');
  const sub = task.subtasks.id(subtaskId);
  if (!sub) throw new ApiError(404, 'Subtask not found', null, 'NOT_FOUND');

  if (payload.title !== undefined) sub.title = payload.title;
  if (payload.isCompleted !== undefined) {
    sub.isCompleted = payload.isCompleted;
    sub.completedAt = payload.isCompleted ? new Date() : null;
  }
  if (task.status !== 'completed') {
    task.completionPercentage = computeCompletionFromSubtasks(task.subtasks) ?? 0;
  }
  await task.save();
  await Promise.all([
    recalculateProjectProgress(userId, task.projectId),
    recalculateGoalProgress(userId, task.goalId),
  ]);
  return getTaskById(userId, task._id);
}

export async function deleteSubtask(userId, taskId, subtaskId) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw new ApiError(404, 'Task not found', null, 'NOT_FOUND');
  const sub = task.subtasks.id(subtaskId);
  if (!sub) throw new ApiError(404, 'Subtask not found', null, 'NOT_FOUND');
  sub.deleteOne();
  if (task.status !== 'completed') {
    task.completionPercentage = computeCompletionFromSubtasks(task.subtasks) ?? task.completionPercentage;
  }
  await task.save();
  await Promise.all([
    recalculateProjectProgress(userId, task.projectId),
    recalculateGoalProgress(userId, task.goalId),
  ]);
  return getTaskById(userId, task._id);
}
