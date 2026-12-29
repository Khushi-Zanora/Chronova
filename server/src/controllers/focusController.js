import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import * as focusService from '../services/focusService.js';

export const overview = asyncHandler(async (req, res) => {
  const data = await focusService.getFocusOverview(req.user);
  return sendSuccess(res, { data });
});

export const start = asyncHandler(async (req, res) => {
  const session = await focusService.startSession(req.userId, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Focus session started', data: { session } });
});

export const pause = asyncHandler(async (req, res) => {
  const session = await focusService.pauseSession(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Focus session paused', data: { session } });
});

export const resume = asyncHandler(async (req, res) => {
  const session = await focusService.resumeSession(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Focus session resumed', data: { session } });
});

export const finish = asyncHandler(async (req, res) => {
  const session = await focusService.finishSession(req.userId, req.params.id, req.body);
  return sendSuccess(res, { message: 'Focus session finished', data: { session } });
});

export const cancel = asyncHandler(async (req, res) => {
  const session = await focusService.cancelSession(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Focus session cancelled', data: { session } });
});

export const assign = asyncHandler(async (req, res) => {
  const session = await focusService.assignSession(req.userId, req.params.id, req.body);
  return sendSuccess(res, { message: 'Focus session assigned', data: { session } });
});

export const manual = asyncHandler(async (req, res) => {
  const session = await focusService.createManualEntry(req.userId, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Manual focus time logged', data: { session } });
});

export const remove = asyncHandler(async (req, res) => {
  await focusService.deleteSession(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Focus session deleted' });
});
