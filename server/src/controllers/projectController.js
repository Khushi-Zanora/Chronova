import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import * as projectService from '../services/projectService.js';

export const list = asyncHandler(async (req, res) => {
  const projects = await projectService.listProjects(req.userId);
  return sendSuccess(res, { data: { projects } });
});

export const create = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.userId, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Project created', data: { project } });
});

export const update = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.userId, req.params.id, req.body);
  return sendSuccess(res, { message: 'Project updated', data: { project } });
});

export const remove = asyncHandler(async (req, res) => {
  await projectService.deleteProject(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Project deleted' });
});
