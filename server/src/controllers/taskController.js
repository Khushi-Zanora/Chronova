import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import * as taskService from '../services/taskService.js';

export const list = asyncHandler(async (req, res) => {
  const tasks = await taskService.listTasks(req.userId, req.query);
  return sendSuccess(res, { data: { tasks } });
});

export const getOne = asyncHandler(async (req, res) => {
  const task = await taskService.getTaskById(req.userId, req.params.id);
  return sendSuccess(res, { data: { task } });
});

export const create = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.userId, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Task created', data: { task } });
});

export const update = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.userId, req.params.id, req.body);
  return sendSuccess(res, { message: 'Task updated', data: { task } });
});

export const complete = asyncHandler(async (req, res) => {
  const task = await taskService.completeTask(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Task completed', data: { task } });
});

export const reopen = asyncHandler(async (req, res) => {
  const task = await taskService.reopenTask(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Task reopened', data: { task } });
});

export const remove = asyncHandler(async (req, res) => {
  await taskService.deleteTask(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Task deleted' });
});

export const addSubtask = asyncHandler(async (req, res) => {
  const task = await taskService.addSubtask(req.userId, req.params.id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Subtask added', data: { task } });
});

export const updateSubtask = asyncHandler(async (req, res) => {
  const task = await taskService.updateSubtask(
    req.userId,
    req.params.id,
    req.params.subtaskId,
    req.body
  );
  return sendSuccess(res, { message: 'Subtask updated', data: { task } });
});

export const removeSubtask = asyncHandler(async (req, res) => {
  const task = await taskService.deleteSubtask(req.userId, req.params.id, req.params.subtaskId);
  return sendSuccess(res, { message: 'Subtask deleted', data: { task } });
});
