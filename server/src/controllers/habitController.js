import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import * as habitService from '../services/habitService.js';

export const list = asyncHandler(async (req, res) => {
  const days = req.query.days ? Number(req.query.days) : 14;
  const data = await habitService.listHabitsWithHistory(req.userId, days);
  return sendSuccess(res, { data });
});

export const create = asyncHandler(async (req, res) => {
  const habit = await habitService.createHabit(req.userId, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Habit created', data: { habit } });
});

export const update = asyncHandler(async (req, res) => {
  const habit = await habitService.updateHabit(req.userId, req.params.id, req.body);
  return sendSuccess(res, { message: 'Habit updated', data: { habit } });
});

export const remove = asyncHandler(async (req, res) => {
  await habitService.deleteHabit(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Habit deleted' });
});

export const toggle = asyncHandler(async (req, res) => {
  const result = await habitService.toggleHabitCompletion(req.userId, req.params.id, req.body);
  return sendSuccess(res, {
    message: result.completed ? 'Habit completed' : 'Habit unchecked',
    data: result,
  });
});
