import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { getCalendarEvents } from '../services/calendarService.js';

export const events = asyncHandler(async (req, res) => {
  const data = await getCalendarEvents(req.userId, req.query.startDate, req.query.endDate);
  return sendSuccess(res, { data });
});
