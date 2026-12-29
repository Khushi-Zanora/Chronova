import {
  Task,
  Goal,
  Project,
  Habit,
  HabitCompletion,
  FocusSession,
  Notification,
  UserAchievement,
} from '../models/index.js';
import { calculateProductivityScore, computeLevelInfo } from '../utils/productivityScore.js';

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function getDashboardOverview(user) {
  const userId = user._id;
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const weekStart = startOfDay(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000));
  const todayKey = formatDateKey(now);

  const workDays = user.preferences?.workDays || [1, 2, 3, 4, 5];
  const isRestDay = !workDays.includes(now.getDay());
  const dailyFocusTargetMinutes = user.preferences?.dailyFocusTargetMinutes || 480;
  const scoreWeights = user.preferences?.scoreWeights || {
    tasks: 40,
    focus: 30,
    habits: 20,
    deadlines: 10,
  };

  const [
    totalTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    activeProjects,
    goalsInProgress,
    upcomingDeadlines,
    activeGoals,
    todayFocusSessions,
    activeFocusSession,
    habitsToday,
    habitCompletionsToday,
    weekFocusSessions,
    weekCompletedTasks,
    unreadNotifications,
    recentAchievements,
  ] = await Promise.all([
    Task.countDocuments({ userId, status: { $ne: 'cancelled' } }),
    Task.countDocuments({ userId, status: 'completed' }),
    Task.countDocuments({ userId, status: { $in: ['todo', 'in_progress'] } }),
    Task.countDocuments({
      userId,
      status: { $in: ['todo', 'in_progress'] },
      deadline: { $lt: now },
    }),
    Project.countDocuments({ userId, status: 'active' }),
    Goal.countDocuments({ userId, status: 'in_progress' }),
    Task.find({
      userId,
      status: { $in: ['todo', 'in_progress'] },
      deadline: { $ne: null },
    })
      .sort({ deadline: 1 })
      .limit(6)
      .populate('categoryId', 'name color')
      .lean(),
    Goal.find({ userId, status: { $in: ['in_progress', 'not_started'] } })
      .sort({ targetDate: 1, createdAt: -1 })
      .limit(5)
      .lean(),
    FocusSession.find({
      userId,
      status: 'completed',
      startedAt: { $gte: todayStart, $lte: todayEnd },
    }).lean(),
    FocusSession.findOne({ userId, status: { $in: ['running', 'paused'] } })
      .sort({ startedAt: -1 })
      .lean(),
    Habit.find({ userId, isArchived: false }).lean(),
    HabitCompletion.find({ userId, dateKey: todayKey }).lean(),
    FocusSession.find({
      userId,
      status: 'completed',
      startedAt: { $gte: weekStart, $lte: todayEnd },
    }).lean(),
    Task.countDocuments({ userId, status: 'completed', completedAt: { $gte: weekStart, $lte: todayEnd } }),
    Notification.countDocuments({ userId, readAt: null }),
    UserAchievement.find({ userId })
      .sort({ unlockedAt: -1 })
      .limit(4)
      .populate('achievementId', 'title description icon code')
      .lean(),
  ]);

  const todayFocusSeconds = todayFocusSessions.reduce((sum, s) => sum + (s.durationSeconds || 0), 0);
  const todayFocusMinutes = Math.round(todayFocusSeconds / 60);
  const focusProgressPercentage =
    dailyFocusTargetMinutes > 0
      ? Math.min(100, Math.round((todayFocusMinutes / dailyFocusTargetMinutes) * 100))
      : 0;

  const dueTodayHabits = habitsToday.filter(
    (h) => h.frequency === 'daily' || (h.scheduleDays || []).includes(now.getDay())
  );
  const completedHabitIds = new Set(habitCompletionsToday.map((c) => c.habitId.toString()));
  const habitsCompletedTodayCount = dueTodayHabits.filter((h) => completedHabitIds.has(h._id.toString())).length;

  const tasksWithDeadlineCount = await Task.countDocuments({
    userId,
    deadline: { $ne: null, $lte: todayEnd },
    status: { $ne: 'cancelled' },
  });
  const deadlinesOnTimeCount = await Task.countDocuments({
    userId,
    deadline: { $ne: null, $lte: todayEnd },
    status: 'completed',
  });

  const productivity = calculateProductivityScore({
    tasksCompleted: completedTasks,
    tasksTotal: totalTasks,
    focusMinutes: todayFocusMinutes,
    focusTargetMinutes: dailyFocusTargetMinutes,
    habitsCompleted: habitsCompletedTodayCount,
    habitsTotal: dueTodayHabits.length,
    deadlinesOnTime: deadlinesOnTimeCount,
    deadlinesTotal: tasksWithDeadlineCount,
    isRestDay,
    weights: scoreWeights,
  });

  // Build real 7-day focus trend array (strictly from DB sessions)
  const focusByDayMap = new Map();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = formatDateKey(d);
    focusByDayMap.set(key, {
      dateKey: key,
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      minutes: 0,
      hours: 0,
    });
  }
  for (const session of weekFocusSessions) {
    const key = formatDateKey(new Date(session.startedAt));
    if (focusByDayMap.has(key)) {
      const entry = focusByDayMap.get(key);
      entry.minutes += Math.round((session.durationSeconds || 0) / 60);
      entry.hours = Number((entry.minutes / 60).toFixed(2));
    }
  }
  const weeklyFocusSeries = Array.from(focusByDayMap.values());
  const weeklyFocusTotalMinutes = weeklyFocusSeries.reduce((sum, d) => sum + d.minutes, 0);

  return {
    meta: {
      isRestDay,
      todayKey,
      unreadNotifications,
      hasAnyData:
        totalTasks > 0 ||
        activeProjects > 0 ||
        goalsInProgress > 0 ||
        habitsToday.length > 0 ||
        weeklyFocusTotalMinutes > 0,
    },
    overview: {
      totalTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
      activeProjects,
      goalsInProgress,
      todayFocusMinutes,
      dailyFocusTargetMinutes,
      weeklyCompletedTasks: weekCompletedTasks,
      weeklyFocusTotalMinutes,
      weeklyProductivityScore: productivity.score,
    },
    focus: {
      todayMinutes: todayFocusMinutes,
      targetMinutes: dailyFocusTargetMinutes,
      remainingMinutes: Math.max(0, dailyFocusTargetMinutes - todayFocusMinutes),
      progressPercentage: focusProgressPercentage,
      sessionCount: todayFocusSessions.length,
      activeSession: activeFocusSession
        ? {
            id: activeFocusSession._id.toString(),
            status: activeFocusSession.status,
            startedAt: activeFocusSession.startedAt,
            pausedAt: activeFocusSession.pausedAt,
            totalPausedMs: activeFocusSession.totalPausedMs,
            taskId: activeFocusSession.taskId,
          }
        : null,
      weeklySeries: weeklyFocusSeries,
    },
    productivity,
    upcomingDeadlines: upcomingDeadlines.map((t) => ({
      id: t._id.toString(),
      title: t.title,
      deadline: t.deadline,
      priority: t.priority,
      status: t.status,
      completionPercentage: t.completionPercentage,
      category: t.categoryId ? { name: t.categoryId.name, color: t.categoryId.color } : null,
    })),
    activeGoals: activeGoals.map((g) => ({
      id: g._id.toString(),
      title: g.title,
      targetDate: g.targetDate,
      status: g.status,
      completionPercentage: g.completionPercentage,
      milestonesTotal: (g.milestones || []).length,
      milestonesCompleted: (g.milestones || []).filter((m) => m.isCompleted).length,
    })),
    rewards: {
      xp: user.gamification?.xp || 0,
      coins: user.gamification?.coins || 0,
      currentStreak: user.gamification?.currentStreak || 0,
      longestStreak: user.gamification?.longestStreak || 0,
      levelInfo: computeLevelInfo(user.gamification?.xp || 0),
      recentAchievements: recentAchievements.map((ua) => ({
        id: ua._id.toString(),
        unlockedAt: ua.unlockedAt,
        title: ua.achievementId?.title || 'Achievement',
        description: ua.achievementId?.description || '',
        icon: ua.achievementId?.icon || 'award',
      })),
    },
  };
}
