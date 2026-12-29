import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import * as assistantService from '../services/assistantService.js';

export const status = asyncHandler(async (req, res) => {
  const data = await assistantService.getAssistantStatus(req.user);
  return sendSuccess(res, { data });
});

export const generate = asyncHandler(async (req, res) => {
  const recommendation = await assistantService.generateRecommendation(req.user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Proposed plan generated. Review and approve before applying changes.',
    data: { recommendation },
  });
});

export const edit = asyncHandler(async (req, res) => {
  const recommendation = await assistantService.editRecommendation(
    req.userId,
    req.params.id,
    req.body
  );
  return sendSuccess(res, { message: 'Proposed plan updated', data: { recommendation } });
});

export const reject = asyncHandler(async (req, res) => {
  const recommendation = await assistantService.rejectRecommendation(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Recommendation rejected', data: { recommendation } });
});

export const apply = asyncHandler(async (req, res) => {
  const result = await assistantService.applyRecommendation(req.userId, req.params.id, req.body);
  return sendSuccess(res, {
    message: `Applied ${result.appliedTaskIds.length} approved change(s)`,
    data: result,
  });
});
