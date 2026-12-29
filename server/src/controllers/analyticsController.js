import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { exportCsv, getAnalytics } from '../services/analyticsService.js';

export const overview = asyncHandler(async (req, res) => {
  const data = await getAnalytics(req.user, req.query);
  return sendSuccess(res, { data });
});

export const exportData = asyncHandler(async (req, res) => {
  const type = ['tasks', 'focus', 'habits', 'goals'].includes(req.query.type)
    ? req.query.type
    : 'tasks';
  const { filename, csv } = await exportCsv(req.userId, type);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(csv);
});
