import { Goal } from '../models/Goal.js';
import { Task } from '../models/Task.js';
import { Project } from '../models/Project.js';
import { ApiError } from '../utils/ApiError.js';
import { recalculateGoalProgress } from './progressHelper.js';
import { awardGoalCompletion } from './rewardService.js';

function formatGoalDates(payload) {
  const data = { ...payload };
  if ('startDate' in data) data.startDate = data.startDate ? new Date(data.startDate) : new Date();
  if ('targetDate' in data) data.targetDate = data.targetDate ? new Date(data.targetDate) : null;
  if (data.milestones) {
    data.milestones = data.milestones.map((m) => ({
      ...m,
      targetDate: m.targetDate ? new Date(m.targetDate) : null,
      completedAt: m.isCompleted ? new Date() : null,
    }));
  }
  return data;
}

export async function listGoals(userId) {
  const [goals, taskCounts, projectCounts] = await Promise.all([
    Goal.find({ userId }).populate('categoryId', 'name color').sort({ targetDate: 1, createdAt: -1 }).lean(),
    Task.aggregate([
      { $match: { userId, goalId: { $ne: null }, status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: '$goalId',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          actualMinutes: { $sum: '$actualMinutes' },
        },
      },
    ]),
    Project.aggregate([
      { $match: { userId, goalId: { $ne: null } } },
      { $group: { _id: '$goalId', total: { $sum: 1 } } },
    ]),
  ]);

  const taskMap = new Map(taskCounts.map((t) => [t._id.toString(), t]));
  const projMap = new Map(projectCounts.map((p) => [p._id.toString(), p]));

  return goals.map((g) => {
    const id = g._id.toString();
    const tc = taskMap.get(id) || { total: 0, completed: 0, actualMinutes: 0 };
    const pc = projMap.get(id) || { total: 0 };
    return {
      ...g,
      id,
      _id: undefined,
      __v: undefined,
      category: g.categoryId ? { id: g.categoryId._id.toString(), name: g.categoryId.name, color: g.categoryId.color } : null,
      taskStats: tc,
      projectCount: pc.total,
    };
  });
}

export async function createGoal(userId, payload) {
  const data = formatGoalDates(payload);
  const goal = await Goal.create({ ...data, userId });
  return recalculateGoalProgress(userId, goal._id);
}

export async function updateGoal(userId, goalId, payload) {
  const goal = await Goal.findOne({ _id: goalId, userId });
  if (!goal) throw new ApiError(404, 'Goal not found', null, 'NOT_FOUND');

  const data = formatGoalDates(payload);
  const justCompleted = data.status === 'completed' && goal.status !== 'completed';
  if (justCompleted) {
    data.completedAt = new Date();
  } else if (data.status && data.status !== 'completed') {
    data.completedAt = null;
  }
  Object.assign(goal, data);
  await goal.save();
  if (justCompleted) {
    await awardGoalCompletion(userId, goal);
  }
  return recalculateGoalProgress(userId, goal._id);
}

export async function deleteGoal(userId, goalId) {
  const goal = await Goal.findOneAndDelete({ _id: goalId, userId });
  if (!goal) throw new ApiError(404, 'Goal not found', null, 'NOT_FOUND');
  await Promise.all([
    Task.updateMany({ userId, goalId }, { $set: { goalId: null } }),
    Project.updateMany({ userId, goalId }, { $set: { goalId: null } }),
  ]);
  return goal;
}

export async function addMilestone(userId, goalId, { title, targetDate }) {
  const goal = await Goal.findOne({ _id: goalId, userId });
  if (!goal) throw new ApiError(404, 'Goal not found', null, 'NOT_FOUND');
  goal.milestones.push({
    title,
    targetDate: targetDate ? new Date(targetDate) : null,
    isCompleted: false,
  });
  await goal.save();
  return recalculateGoalProgress(userId, goal._id);
}

export async function updateMilestone(userId, goalId, milestoneId, payload) {
  const goal = await Goal.findOne({ _id: goalId, userId });
  if (!goal) throw new ApiError(404, 'Goal not found', null, 'NOT_FOUND');
  const ms = goal.milestones.id(milestoneId);
  if (!ms) throw new ApiError(404, 'Milestone not found', null, 'NOT_FOUND');

  if (payload.title !== undefined) ms.title = payload.title;
  if ('targetDate' in payload) ms.targetDate = payload.targetDate ? new Date(payload.targetDate) : null;
  if (payload.isCompleted !== undefined) {
    ms.isCompleted = payload.isCompleted;
    ms.completedAt = payload.isCompleted ? new Date() : null;
  }
  await goal.save();
  return recalculateGoalProgress(userId, goal._id);
}

export async function deleteMilestone(userId, goalId, milestoneId) {
  const goal = await Goal.findOne({ _id: goalId, userId });
  if (!goal) throw new ApiError(404, 'Goal not found', null, 'NOT_FOUND');
  const ms = goal.milestones.id(milestoneId);
  if (!ms) throw new ApiError(404, 'Milestone not found', null, 'NOT_FOUND');
  ms.deleteOne();
  await goal.save();
  return recalculateGoalProgress(userId, goal._id);
}
