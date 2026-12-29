import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { ApiError } from '../utils/ApiError.js';
import { recalculateGoalProgress } from './progressHelper.js';
import { evaluateAchievements } from './rewardService.js';

function formatProjectDates(payload) {
  const data = { ...payload };
  if ('startDate' in data) data.startDate = data.startDate ? new Date(data.startDate) : new Date();
  if ('targetDate' in data) data.targetDate = data.targetDate ? new Date(data.targetDate) : null;
  return data;
}

export async function listProjects(userId) {
  const [projects, taskStats] = await Promise.all([
    Project.find({ userId })
      .populate('categoryId', 'name color')
      .populate('goalId', 'title')
      .sort({ createdAt: -1 })
      .lean(),
    Task.aggregate([
      { $match: { userId, projectId: { $ne: null }, status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: '$projectId',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          actualMinutes: { $sum: '$actualMinutes' },
        },
      },
    ]),
  ]);

  const statsMap = new Map(taskStats.map((s) => [s._id.toString(), s]));

  return projects.map((p) => {
    const id = p._id.toString();
    return {
      ...p,
      id,
      _id: undefined,
      __v: undefined,
      taskStats: statsMap.get(id) || { total: 0, completed: 0, actualMinutes: 0 },
    };
  });
}

export async function createProject(userId, payload) {
  const data = formatProjectDates(payload);
  const project = await Project.create({ ...data, userId });
  await recalculateGoalProgress(userId, project.goalId);
  return project;
}

export async function updateProject(userId, projectId, payload) {
  const project = await Project.findOne({ _id: projectId, userId });
  if (!project) throw new ApiError(404, 'Project not found', null, 'NOT_FOUND');

  const prevGoalId = project.goalId;
  const data = formatProjectDates(payload);
  const justCompleted = data.status === 'completed' && project.status !== 'completed';
  if (justCompleted) {
    data.completedAt = new Date();
  } else if (data.status && data.status !== 'completed') {
    data.completedAt = null;
  }
  Object.assign(project, data);
  await project.save();

  if (justCompleted) {
    await evaluateAchievements(userId);
  }

  await Promise.all([
    prevGoalId ? recalculateGoalProgress(userId, prevGoalId) : null,
    project.goalId && project.goalId.toString() !== prevGoalId?.toString()
      ? recalculateGoalProgress(userId, project.goalId)
      : null,
  ]);

  return project;
}

export async function deleteProject(userId, projectId) {
  const project = await Project.findOneAndDelete({ _id: projectId, userId });
  if (!project) throw new ApiError(404, 'Project not found', null, 'NOT_FOUND');
  await Task.updateMany({ userId, projectId }, { $set: { projectId: null } });
  if (project.goalId) await recalculateGoalProgress(userId, project.goalId);
  return project;
}
