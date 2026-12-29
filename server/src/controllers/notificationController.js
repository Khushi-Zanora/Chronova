import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import * as notificationService from '../services/notificationService.js';

export const list = asyncHandler(async (req, res) => {
  const unreadOnly = req.query.unreadOnly === 'true';
  const data = await notificationService.listNotifications(req.userId, { unreadOnly });
  return sendSuccess(res, { data });
});

export const scan = asyncHandler(async (req, res) => {
  const result = await notificationService.runReminderScan(req.userId);
  const data = await notificationService.listNotifications(req.userId);
  return sendSuccess(res, {
    message: result.createdCount > 0 ? `${result.createdCount} new alert(s) found` : 'All caught up',
    data: { ...data, scan: result },
  });
});

export const read = asyncHandler(async (req, res) => {
  const notification = await notificationService.markAsRead(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Marked as read', data: { notification } });
});

export const readAll = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllAsRead(req.userId);
  return sendSuccess(res, { message: 'All notifications marked as read', data });
});

export const remove = asyncHandler(async (req, res) => {
  await notificationService.deleteNotification(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Notification deleted' });
});
