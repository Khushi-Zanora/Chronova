import {
  Habit,
  HabitCompletion,
  Notification,
  Task,
  User,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';

function dateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function createIfNotExists({ userId, type, title, message, relatedType, relatedId, dedupeSince }) {
  const existing = await Notification.findOne({
    userId,
    type,
    relatedId,
    createdAt: { $gte: dedupeSince },
  }).lean();
  if (existing) return null;

  return Notification.create({
    userId,
    type,
    title,
    message,
    relatedType,
    relatedId,
    sentAt: new Date(),
    channels: { inApp: true, browser: true },
  });
}

/**
 * Reliable backend reminder scan. Safe to run on a periodic interval
 * or manually on demand. Deduplicates alerts per day.
 */
export async function runReminderScan(targetUserId = null) {
  const now = new Date();
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const todayKey = dateKey(now);
  const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const userQuery = targetUserId ? { _id: targetUserId } : {};
  const users = await User.find(userQuery).select('_id preferences.notifications').lean();
  let createdCount = 0;

  for (const user of users) {
    const prefs = user.preferences?.notifications || {};
    if (prefs.inApp === false) continue;

    // 1. Overdue & approaching deadline alerts
    if (prefs.deadlineReminders !== false) {
      const openTasks = await Task.find({
        userId: user._id,
        status: { $in: ['todo', 'in_progress'] },
        deadline: { $ne: null },
      }).lean();

      for (const t of openTasks) {
        const dl = new Date(t.deadline);
        const diffMs = dl.getTime() - now.getTime();
        if (diffMs < 0) {
          const n = await createIfNotExists({
            userId: user._id,
            type: 'overdue',
            title: 'Overdue Task',
            message: `"${t.title}" is past its deadline.`,
            relatedType: 'task',
            relatedId: t._id,
            dedupeSince: dayStart,
          });
          if (n) createdCount += 1;
        } else {
          const reminderWindowMs = t.reminder?.enabled
            ? (t.reminder.minutesBefore || 60) * 60000
            : 24 * 3600000;
          if (diffMs <= reminderWindowMs) {
            const hrs = Math.max(1, Math.round(diffMs / 3600000));
            const n = await createIfNotExists({
              userId: user._id,
              type: 'deadline',
              title: 'Upcoming Deadline',
              message: `"${t.title}" is due in ~${hrs}h.`,
              relatedType: 'task',
              relatedId: t._id,
              dedupeSince: dayStart,
            });
            if (n) createdCount += 1;
          }
        }
      }
    }

    // 2. Daily habit reminders
    if (prefs.habitReminders !== false) {
      const [habits, completions] = await Promise.all([
        Habit.find({ userId: user._id, isArchived: false }).lean(),
        HabitCompletion.find({ userId: user._id, dateKey: todayKey }).lean(),
      ]);
      const doneSet = new Set(completions.map((c) => c.habitId.toString()));

      for (const h of habits) {
        if (doneSet.has(h._id.toString())) continue;
        const scheduledToday =
          h.frequency === 'daily' || (h.scheduleDays || []).includes(now.getDay());
        if (!scheduledToday) continue;

        if (h.reminderTime && currentHHMM >= h.reminderTime) {
          const n = await createIfNotExists({
            userId: user._id,
            type: 'habit',
            title: 'Daily Habit Reminder',
            message: `Don't break your streak — complete "${h.title}" today.`,
            relatedType: 'habit',
            relatedId: h._id,
            dedupeSince: dayStart,
          });
          if (n) createdCount += 1;
        }
      }
    }
  }

  return { createdCount, scannedUsers: users.length, scannedAt: now.toISOString() };
}

export async function listNotifications(userId, { unreadOnly = false } = {}) {
  const query = { userId };
  if (unreadOnly) query.readAt = null;

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(query).sort({ createdAt: -1 }).limit(100),
    Notification.countDocuments({ userId, readAt: null }),
  ]);

  return { notifications, unreadCount };
}

export async function markAsRead(userId, notificationId) {
  const n = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!n) throw new ApiError(404, 'Notification not found', null, 'NOT_FOUND');
  return n;
}

export async function markAllAsRead(userId) {
  await Notification.updateMany({ userId, readAt: null }, { $set: { readAt: new Date() } });
  return { unreadCount: 0 };
}

export async function deleteNotification(userId, notificationId) {
  const n = await Notification.findOneAndDelete({ _id: notificationId, userId });
  if (!n) throw new ApiError(404, 'Notification not found', null, 'NOT_FOUND');
  return n;
}
