import { Task } from '../models/Task.js';
import { Goal } from '../models/Goal.js';
import { Project } from '../models/Project.js';
import { Habit } from '../models/Habit.js';
import { HabitCompletion } from '../models/HabitCompletion.js';
import { FocusSession } from '../models/FocusSession.js';
import { Category } from '../models/Category.js';

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function keyOf(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

function resolveRange(range, startDate, endDate) {
  const now = new Date();
  let end = endOfDay(now);
  let start;
  if (range === 'custom' && startDate && endDate) {
    start = startOfDay(new Date(startDate));
    end = endOfDay(new Date(endDate));
  } else {
    const days = range === '7d' ? 7 : range === '14d' ? 14 : range === '90d' ? 90 : 30;
    start = startOfDay(new Date(now.getTime() - (days - 1) * 86400000));
  }
  const spanMs = end.getTime() - start.getTime() + 1;
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(start.getTime() - spanMs);
  return { start, end, prevStart, prevEnd };
}

export async function getAnalytics(user, { range = '30d', startDate, endDate } = {}) {
  const userId = user._id;
  const { start, end, prevStart, prevEnd } = resolveRange(range, startDate, endDate);

  const [
    sessions,
    prevSessions,
    tasks,
    categories,
    projects,
    habits,
    habitCompletions,
  ] = await Promise.all([
    FocusSession.find({ userId, status: 'completed', startedAt: { $gte: start, $lte: end } })
      .populate('taskId', 'title')
      .populate('categoryId', 'name color')
      .lean(),
    FocusSession.find({ userId, status: 'completed', startedAt: { $gte: prevStart, $lte: prevEnd } }).lean(),
    Task.find({ userId, status: { $ne: 'cancelled' } })
      .populate('categoryId', 'name color')
      .lean(),
    Category.find({ userId }).lean(),
    Project.find({ userId, status: { $ne: 'archived' } }).lean(),
    Habit.find({ userId, isArchived: false }).lean(),
    HabitCompletion.find({ userId, dateKey: { $gte: keyOf(start), $lte: keyOf(end) } }).lean(),
  ]);

  // Daily focus series
  const dayMap = new Map();
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
  for (let i = 0; i < totalDays; i += 1) {
    const d = new Date(start.getTime() + i * 86400000);
    dayMap.set(keyOf(d), {
      dateKey: keyOf(d),
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      minutes: 0,
      hours: 0,
    });
  }

  const focusByCategoryMap = new Map();
  const focusByTaskMap = new Map();
  let totalFocusSeconds = 0;

  for (const s of sessions) {
    const sec = s.durationSeconds || 0;
    const mins = sec / 60;
    totalFocusSeconds += sec;

    const dk = keyOf(s.startedAt);
    if (dayMap.has(dk)) {
      const entry = dayMap.get(dk);
      entry.minutes = Math.round(entry.minutes + mins);
      entry.hours = Number((entry.minutes / 60).toFixed(2));
    }

    const catName = s.categoryId?.name || 'Unassigned';
    const catColor = s.categoryId?.color || '#64748B';
    if (!focusByCategoryMap.has(catName)) {
      focusByCategoryMap.set(catName, { name: catName, color: catColor, minutes: 0, hours: 0 });
    }
    const cEntry = focusByCategoryMap.get(catName);
    cEntry.minutes = Math.round(cEntry.minutes + mins);
    cEntry.hours = Number((cEntry.minutes / 60).toFixed(2));

    const taskName = s.taskId?.title || s.label || 'Unassigned';
    if (!focusByTaskMap.has(taskName)) {
      focusByTaskMap.set(taskName, { name: taskName, minutes: 0, hours: 0 });
    }
    const tEntry = focusByTaskMap.get(taskName);
    tEntry.minutes = Math.round(tEntry.minutes + mins);
    tEntry.hours = Number((tEntry.minutes / 60).toFixed(2));
  }

  const dailyFocus = Array.from(dayMap.values());
  const prevTotalMinutes = Math.round(
    prevSessions.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60
  );
  const totalFocusMinutes = Math.round(totalFocusSeconds / 60);
  const avgDailyMinutes = Math.round(totalFocusMinutes / totalDays);
  const highestDay = dailyFocus.reduce(
    (best, d) => (d.minutes > best.minutes ? d : best),
    { label: null, minutes: 0, hours: 0 }
  );

  // Task distribution charts
  const tasksByCategoryMap = new Map();
  const statusCounts = { completed: 0, in_progress: 0, todo: 0 };
  const priorityCounts = { urgent: 0, high: 0, medium: 0, low: 0 };
  let deadlineTotal = 0;
  let deadlineOnTime = 0;

  for (const t of tasks) {
    if (t.status in statusCounts) statusCounts[t.status] += 1;
    if (t.priority in priorityCounts) priorityCounts[t.priority] += 1;

    const cName = t.categoryId?.name || 'Uncategorized';
    const cColor = t.categoryId?.color || '#64748B';
    if (!tasksByCategoryMap.has(cName)) {
      tasksByCategoryMap.set(cName, { name: cName, color: cColor, value: 0 });
    }
    tasksByCategoryMap.get(cName).value += 1;

    if (t.deadline && t.deadline >= start && t.deadline <= end) {
      deadlineTotal += 1;
      if (t.status === 'completed' && (!t.completedAt || t.completedAt <= t.deadline)) {
        deadlineOnTime += 1;
      }
    }
  }

  // Habit consistency per habit
  const compByHabit = new Map();
  for (const c of habitCompletions) {
    const id = c.habitId.toString();
    compByHabit.set(id, (compByHabit.get(id) || 0) + 1);
  }
  const habitConsistency = habits.map((h) => ({
    id: h._id.toString(),
    name: h.title,
    color: h.color || '#10B981',
    completions: compByHabit.get(h._id.toString()) || 0,
    rate: Math.min(100, Math.round(((compByHabit.get(h._id.toString()) || 0) / totalDays) * 100)),
    currentStreak: h.currentStreak || 0,
  }));

  const focusChangePct =
    prevTotalMinutes > 0
      ? Math.round(((totalFocusMinutes - prevTotalMinutes) / prevTotalMinutes) * 100)
      : null;

  return {
    range: { start, end, days: totalDays },
    summary: {
      totalFocusMinutes,
      totalFocusHours: Number((totalFocusMinutes / 60).toFixed(2)),
      avgDailyMinutes,
      highestDay: highestDay.minutes > 0 ? highestDay : null,
      prevTotalMinutes,
      focusChangePct,
      totalTasks: tasks.length,
      completedTasks: statusCounts.completed,
      deadlineTotal,
      deadlineOnTime,
      deadlineAdherencePct: deadlineTotal > 0 ? Math.round((deadlineOnTime / deadlineTotal) * 100) : null,
      categoryCount: categories.length,
    },
    charts: {
      dailyFocus,
      focusByCategory: Array.from(focusByCategoryMap.values()).sort((a, b) => b.minutes - a.minutes),
      focusByTask: Array.from(focusByTaskMap.values()).sort((a, b) => b.minutes - a.minutes).slice(0, 8),
      tasksByCategory: Array.from(tasksByCategoryMap.values()).sort((a, b) => b.value - a.value),
      tasksByStatus: [
        { name: 'Completed', value: statusCounts.completed, color: '#10B981' },
        { name: 'In Progress', value: statusCounts.in_progress, color: '#3B82F6' },
        { name: 'To Do', value: statusCounts.todo, color: '#94A3B8' },
      ].filter((x) => x.value > 0),
      tasksByPriority: [
        { name: 'Urgent', value: priorityCounts.urgent, color: '#EF4444' },
        { name: 'High', value: priorityCounts.high, color: '#F59E0B' },
        { name: 'Medium', value: priorityCounts.medium, color: '#3B82F6' },
        { name: 'Low', value: priorityCounts.low, color: '#64748B' },
      ].filter((x) => x.value > 0),
      projectProgress: projects.map((p) => ({
        name: p.title,
        completion: p.completionPercentage || 0,
        color: p.color || '#3B82F6',
      })),
      habitConsistency,
    },
  };
}

function csvEscape(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toCsv(headers, rows) {
  const lines = [headers.map(csvEscape).join(',')];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(','));
  }
  return lines.join('\n');
}

export async function exportCsv(userId, type = 'tasks') {
  if (type === 'focus') {
    const sessions = await FocusSession.find({ userId, status: 'completed' })
      .populate('taskId', 'title')
      .populate('categoryId', 'name')
      .sort({ startedAt: -1 })
      .lean();
    return {
      filename: `chronova-focus-${keyOf(new Date())}.csv`,
      csv: toCsv(
        ['Date', 'Started At', 'Ended At', 'Duration (min)', 'Task', 'Category', 'Manual Entry', 'Notes'],
        sessions.map((s) => [
          keyOf(s.startedAt),
          s.startedAt?.toISOString(),
          s.endedAt?.toISOString(),
          Math.round((s.durationSeconds || 0) / 60),
          s.taskId?.title || s.label || 'Unassigned',
          s.categoryId?.name || 'Unassigned',
          s.isManual ? 'Yes' : 'No',
          s.notes || '',
        ])
      ),
    };
  }

  if (type === 'habits') {
    const habits = await Habit.find({ userId }).lean();
    return {
      filename: `chronova-habits-${keyOf(new Date())}.csv`,
      csv: toCsv(
        ['Title', 'Frequency', 'Target Per Day', 'Unit', 'Current Streak', 'Longest Streak', 'Archived'],
        habits.map((h) => [
          h.title,
          h.frequency,
          h.targetPerDay,
          h.unit,
          h.currentStreak,
          h.longestStreak,
          h.isArchived ? 'Yes' : 'No',
        ])
      ),
    };
  }

  if (type === 'goals') {
    const goals = await Goal.find({ userId }).lean();
    return {
      filename: `chronova-goals-${keyOf(new Date())}.csv`,
      csv: toCsv(
        ['Title', 'Status', 'Completion %', 'Target Date', 'Milestones Done', 'Milestones Total'],
        goals.map((g) => [
          g.title,
          g.status,
          g.completionPercentage,
          g.targetDate?.toISOString() || '',
          (g.milestones || []).filter((m) => m.isCompleted).length,
          (g.milestones || []).length,
        ])
      ),
    };
  }

  const tasks = await Task.find({ userId })
    .populate('categoryId', 'name')
    .populate('projectId', 'title')
    .sort({ createdAt: -1 })
    .lean();
  return {
    filename: `chronova-tasks-${keyOf(new Date())}.csv`,
    csv: toCsv(
      ['Title', 'Status', 'Priority', 'Type', 'Category', 'Project', 'Deadline', 'Estimated (min)', 'Actual (min)', 'Completion %'],
      tasks.map((t) => [
        t.title,
        t.status,
        t.priority,
        t.taskType,
        t.categoryId?.name || '',
        t.projectId?.title || '',
        t.deadline?.toISOString() || '',
        t.estimatedMinutes || 0,
        t.actualMinutes || 0,
        t.completionPercentage || 0,
      ])
    ),
  };
}
