import { Task } from '../models/Task.js';
import { Goal } from '../models/Goal.js';
import { Project } from '../models/Project.js';

export async function recalculateProjectProgress(userId, projectId) {
  if (!projectId) return null;
  const project = await Project.findOne({ _id: projectId, userId });
  if (!project) return null;

  const tasks = await Task.find({ userId, projectId, status: { $ne: 'cancelled' } }).lean();
  if (tasks.length === 0) {
    project.actualMinutes = 0;
    if (project.status !== 'completed') {
      project.completionPercentage = 0;
    }
    await project.save();
    return project;
  }

  const totalPct = tasks.reduce(
    (sum, t) => sum + (t.status === 'completed' ? 100 : t.completionPercentage || 0),
    0
  );
  const actualMinutes = tasks.reduce((sum, t) => sum + (t.actualMinutes || 0), 0);
  const estimatedMinutes = tasks.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);

  project.completionPercentage = Math.round(totalPct / tasks.length);
  project.actualMinutes = actualMinutes;
  if (estimatedMinutes > 0) {
    project.estimatedMinutes = estimatedMinutes;
  }
  await project.save();
  return project;
}

export async function recalculateGoalProgress(userId, goalId) {
  if (!goalId) return null;
  const goal = await Goal.findOne({ _id: goalId, userId });
  if (!goal) return null;

  const [tasks, projects] = await Promise.all([
    Task.find({ userId, goalId, status: { $ne: 'cancelled' } }).lean(),
    Project.find({ userId, goalId, status: { $ne: 'archived' } }).lean(),
  ]);

  const milestones = goal.milestones || [];
  const totalItems = milestones.length + tasks.length;

  let pct = 0;
  if (totalItems > 0) {
    const milestoneDone = milestones.filter((m) => m.isCompleted).length;
    const taskPctSum = tasks.reduce(
      (sum, t) => sum + (t.status === 'completed' ? 100 : t.completionPercentage || 0),
      0
    );
    pct = Math.round((milestoneDone * 100 + taskPctSum) / totalItems);
  } else if (projects.length > 0) {
    const projSum = projects.reduce((sum, p) => sum + (p.completionPercentage || 0), 0);
    pct = Math.round(projSum / projects.length);
  } else if (goal.status === 'completed') {
    pct = 100;
  }

  const actualMinutes =
    tasks.reduce((sum, t) => sum + (t.actualMinutes || 0), 0) +
    projects.reduce((sum, p) => sum + (p.actualMinutes || 0), 0);

  goal.completionPercentage = Math.min(100, Math.max(0, pct));
  goal.actualMinutes = actualMinutes;
  await goal.save();
  return goal;
}
