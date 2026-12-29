import { Habit } from '../models/Habit.js';
import { HabitCompletion } from '../models/HabitCompletion.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { awardHabitCompletion } from './rewardService.js';

export function formatDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isScheduledForDay(habit, dayOfWeek) {
  if (habit.frequency === 'daily') return true;
  return (habit.scheduleDays || [0, 1, 2, 3, 4, 5, 6]).includes(dayOfWeek);
}

export async function recomputeHabitStreaks(userId, habit) {
  const completions = await HabitCompletion.find({ userId, habitId: habit._id })
    .select('dateKey')
    .sort({ dateKey: -1 })
    .lean();

  const doneSet = new Set(completions.map((c) => c.dateKey));
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Current streak: walk backward up to 365 scheduled days; allow today to be unchecked without breaking yesterday's streak
  let currentStreak = 0;
  for (let i = 0; i < 365; i += 1) {
    const d = new Date(today.getTime() - i * 86400000);
    if (!isScheduledForDay(habit, d.getDay())) continue;
    const key = formatDateKey(d);
    if (doneSet.has(key)) {
      currentStreak += 1;
    } else if (i === 0) {
      // Today not yet completed — keep checking yesterday
      continue;
    } else {
      break;
    }
  }

  // Longest streak: scan sorted completion dates across scheduled days
  let longestStreak = Math.max(habit.longestStreak || 0, currentStreak);
  if (completions.length > 0) {
    const oldest = new Date(`${completions[completions.length - 1].dateKey}T00:00:00`);
    let running = 0;
    for (let d = new Date(oldest); d <= today; d = new Date(d.getTime() + 86400000)) {
      if (!isScheduledForDay(habit, d.getDay())) continue;
      if (doneSet.has(formatDateKey(d))) {
        running += 1;
        if (running > longestStreak) longestStreak = running;
      } else {
        running = 0;
      }
    }
  }

  habit.currentStreak = currentStreak;
  habit.longestStreak = longestStreak;
  await habit.save();
  return habit;
}

export async function listHabitsWithHistory(userId, days = 14) {
  const safeDays = Math.min(90, Math.max(7, Number(days) || 14));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dateKeys = [];
  for (let i = safeDays - 1; i >= 0; i -= 1) {
    dateKeys.push(formatDateKey(new Date(today.getTime() - i * 86400000)));
  }

  const [habits, completions] = await Promise.all([
    Habit.find({ userId, isArchived: false })
      .populate('categoryId', 'name color')
      .sort({ createdAt: 1 })
      .lean(),
    HabitCompletion.find({
      userId,
      dateKey: { $gte: dateKeys[0], $lte: dateKeys[dateKeys.length - 1] },
    }).lean(),
  ]);

  const byHabit = new Map();
  for (const c of completions) {
    const hid = c.habitId.toString();
    if (!byHabit.has(hid)) byHabit.set(hid, new Set());
    byHabit.get(hid).add(c.dateKey);
  }

  const todayKey = dateKeys[dateKeys.length - 1];
  const enriched = habits.map((h) => {
    const id = h._id.toString();
    const completedSet = byHabit.get(id) || new Set();
    const history = dateKeys.map((dk) => {
      const dow = new Date(`${dk}T00:00:00`).getDay();
      return {
        dateKey: dk,
        completed: completedSet.has(dk),
        scheduled: isScheduledForDay(h, dow),
      };
    });
    const last7 = history.slice(-7);
    const scheduled7 = last7.filter((d) => d.scheduled).length;
    const completed7 = last7.filter((d) => d.scheduled && d.completed).length;

    return {
      ...h,
      id,
      _id: undefined,
      __v: undefined,
      completedToday: completedSet.has(todayKey),
      weeklyRate: scheduled7 > 0 ? Math.round((completed7 / scheduled7) * 100) : null,
      history,
    };
  });

  // Daily summary series for last 7 days chart
  const last7Keys = dateKeys.slice(-7);
  const dailySummary = last7Keys.map((dk) => {
    const dow = new Date(`${dk}T00:00:00`).getDay();
    let scheduled = 0;
    let completed = 0;
    for (const h of habits) {
      if (isScheduledForDay(h, dow)) {
        scheduled += 1;
        if (byHabit.get(h._id.toString())?.has(dk)) completed += 1;
      }
    }
    return {
      dateKey: dk,
      label: new Date(`${dk}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' }),
      completed,
      scheduled,
      rate: scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0,
    };
  });

  return {
    habits: enriched,
    todayKey,
    dateKeys: last7Keys,
    dailySummary,
  };
}

export async function createHabit(userId, payload) {
  const habit = await Habit.create({
    ...payload,
    scheduleDays:
      payload.frequency === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : payload.scheduleDays,
    userId,
  });
  return habit;
}

export async function updateHabit(userId, habitId, payload) {
  const habit = await Habit.findOne({ _id: habitId, userId });
  if (!habit) throw new ApiError(404, 'Habit not found', null, 'NOT_FOUND');

  Object.assign(habit, payload);
  if (habit.frequency === 'daily') {
    habit.scheduleDays = [0, 1, 2, 3, 4, 5, 6];
  }
  await habit.save();
  return recomputeHabitStreaks(userId, habit);
}

export async function deleteHabit(userId, habitId) {
  const habit = await Habit.findOneAndDelete({ _id: habitId, userId });
  if (!habit) throw new ApiError(404, 'Habit not found', null, 'NOT_FOUND');
  await HabitCompletion.deleteMany({ userId, habitId });
  return habit;
}

export async function toggleHabitCompletion(userId, habitId, { dateKey, value = 1, notes = '' } = {}) {
  const habit = await Habit.findOne({ _id: habitId, userId });
  if (!habit) throw new ApiError(404, 'Habit not found', null, 'NOT_FOUND');

  const key = dateKey || formatDateKey(new Date());
  const existing = await HabitCompletion.findOne({ userId, habitId, dateKey: key });

  let completed;
  if (existing) {
    await existing.deleteOne();
    completed = false;
  } else {
    await HabitCompletion.create({ userId, habitId, dateKey: key, value, notes });
    completed = true;
  }

  await recomputeHabitStreaks(userId, habit);

  if (completed) {
    // Sync user's overall streak with best active habit streak
    const bestHabit = await Habit.findOne({ userId, isArchived: false })
      .sort({ currentStreak: -1 })
      .select('currentStreak longestStreak')
      .lean();
    if (bestHabit) {
      await User.findByIdAndUpdate(userId, {
        $set: {
          'gamification.currentStreak': bestHabit.currentStreak,
          'gamification.lastActiveDate': key,
        },
        $max: {
          'gamification.longestStreak': bestHabit.longestStreak,
        },
      });
    }
    await awardHabitCompletion(userId, habit, key);
  }

  return { habit, dateKey: key, completed };
}
