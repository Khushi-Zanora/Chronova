import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { getDashboardOverview } from '../services/dashboardService.js';

export const overview = asyncHandler(async (req, res) => {
  const data = await getDashboardOverview(req.user);
  return sendSuccess(res, { data });
});
