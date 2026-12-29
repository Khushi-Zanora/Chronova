import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import * as goalService from '../services/goalService.js';

export const list = asyncHandler(async (req, res) => {
  const goals = await goalService.listGoals(req.userId);
  return sendSuccess(res, { data: { goals } });
});

export const create = asyncHandler(async (req, res) => {
  const goal = await goalService.createGoal(req.userId, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Goal created', data: { goal } });
});

export const update = asyncHandler(async (req, res) => {
  const goal = await goalService.updateGoal(req.userId, req.params.id, req.body);
  return sendSuccess(res, { message: 'Goal updated', data: { goal } });
});

export const remove = asyncHandler(async (req, res) => {
  await goalService.deleteGoal(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Goal deleted' });
});

export const addMilestone = asyncHandler(async (req, res) => {
  const goal = await goalService.addMilestone(req.userId, req.params.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Milestone added', data: { goal } });
});

export const updateMilestone = asyncHandler(async (req, res) => {
  const goal = await goalService.updateMilestone(
    req.userId,
    req.params.id,
    req.params.milestoneId,
    req.body
  );
  return sendSuccess(res, { message: 'Milestone updated', data: { goal } });
});

export const removeMilestone = asyncHandler(async (req, res) => {
  const goal = await goalService.deleteMilestone(req.userId, req.params.id, req.params.milestoneId);
  return sendSuccess(res, { message: 'Milestone deleted', data: { goal } });
});
