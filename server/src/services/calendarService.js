import { Task } from '../models/Task.js';
import { Goal } from '../models/Goal.js';
import { Project } from '../models/Project.js';
import { FocusSession } from '../models/FocusSession.js';
import { Habit } from '../models/Habit.js';
import { HabitCompletion } from '../models/HabitCompletion.js';

function dateKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function getCalendarEvents(userId, startDateStr, endDateStr) {
  const start = new Date(startDateStr);
  const end = new Date(endDateStr);

  const [tasks, goals, projects, sessions, habits, completions] = await Promise.all([
    Task.find({
      userId,
      status: { $ne: 'cancelled' },
      deadline: { $gte: start, $lte: end },
    })
      .populate('categoryId', 'name color')
      .lean(),
    Goal.find({
      userId,
      status: { $ne: 'archived' },
    }).lean(),
    Project.find({
      userId,
      targetDate: { $gte: start, $lte: end },
      status: { $ne: 'archived' },
    }).lean(),
    FocusSession.find({
      userId,
      status: 'completed',
      startedAt: { $gte: start, $lte: end },
    })
      .populate('taskId', 'title')
      .populate('categoryId', 'name color')
      .lean(),
    Habit.find({ userId, isArchived: false }).lean(),
    HabitCompletion.find({
      userId,
      dateKey: { $gte: dateKey(start), $lte: dateKey(end) },
    }).lean(),
  ]);

  const events = [];

  for (const t of tasks) {
    events.push({
      id: `task-${t._id}`,
      refId: t._id.toString(),
      kind: 'task',
      title: t.title,
      date: t.deadline,
      status: t.status,
      priority: t.priority,
      color: t.categoryId?.color || '#7C3AED',
      route: '/tasks',
    });
  }

  for (const g of goals) {
    if (g.targetDate && g.targetDate >= start && g.targetDate <= end) {
      events.push({
        id: `goal-${g._id}`,
        refId: g._id.toString(),
        kind: 'goal',
        title: `Goal: ${g.title}`,
        date: g.targetDate,
        status: g.status,
        color: '#3B82F6',
        route: '/goals',
      });
    }
    for (const ms of g.milestones || []) {
      if (ms.targetDate && ms.targetDate >= start && ms.targetDate <= end) {
        events.push({
          id: `ms-${ms._id}`,
          refId: g._id.toString(),
          kind: 'milestone',
          title: `Milestone: ${ms.title}`,
          date: ms.targetDate,
          status: ms.isCompleted ? 'completed' : 'pending',
          color: '#6366F1',
          route: '/goals',
        });
      }
    }
  }

  for (const p of projects) {
    events.push({
      id: `proj-${p._id}`,
      refId: p._id.toString(),
      kind: 'project',
      title: `Project: ${p.title}`,
      date: p.targetDate,
      status: p.status,
      color: p.color || '#3B82F6',
      route: '/goals',
    });
  }

  for (const s of sessions) {
    events.push({
      id: `focus-${s._id}`,
      refId: s._id.toString(),
      kind: 'focus',
      title: s.taskId?.title ? `Focus: ${s.taskId.title}` : s.label || 'Focus Session',
      date: s.startedAt,
      durationMinutes: Math.round((s.durationSeconds || 0) / 60),
      color: s.categoryId?.color || '#10B981',
      route: '/focus',
    });
  }

  const habitMap = new Map(habits.map((h) => [h._id.toString(), h]));
  for (const c of completions) {
    const h = habitMap.get(c.habitId.toString());
    if (!h) continue;
    events.push({
      id: `habit-${c._id}`,
      refId: h._id.toString(),
      kind: 'habit',
      title: `Habit: ${h.title}`,
      date: new Date(`${c.dateKey}T12:00:00`),
      status: 'completed',
      color: h.color || '#10B981',
      route: '/habits',
    });
  }

  events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Separate upcoming chronological timeline (next 20 uncompleted tasks/goals/milestones/projects)
  const now = new Date();
  const upcomingTimeline = await buildTimeline(userId, now);

  return { events, timeline: upcomingTimeline };
}

async function buildTimeline(userId, now) {
  const [tasks, goals, projects] = await Promise.all([
    Task.find({
      userId,
      status: { $in: ['todo', 'in_progress'] },
      deadline: { $ne: null },
    })
      .sort({ deadline: 1 })
      .limit(15)
      .populate('categoryId', 'name color')
      .lean(),
    Goal.find({
      userId,
      status: { $in: ['not_started', 'in_progress'] },
    }).lean(),
    Project.find({
      userId,
      status: { $in: ['planning', 'active'] },
      targetDate: { $ne: null },
    }).lean(),
  ]);

  const items = [];
  for (const t of tasks) {
    items.push({
      id: `tl-task-${t._id}`,
      kind: 'task',
      title: t.title,
      date: t.deadline,
      overdue: new Date(t.deadline) < now,
      priority: t.priority,
      completionPercentage: t.completionPercentage,
      color: t.categoryId?.color || '#7C3AED',
      route: '/tasks',
    });
  }
  for (const g of goals) {
    if (g.targetDate) {
      items.push({
        id: `tl-goal-${g._id}`,
        kind: 'goal',
        title: g.title,
        date: g.targetDate,
        overdue: new Date(g.targetDate) < now,
        completionPercentage: g.completionPercentage,
        color: '#3B82F6',
        route: '/goals',
      });
    }
    for (const ms of g.milestones || []) {
      if (!ms.isCompleted && ms.targetDate) {
        items.push({
          id: `tl-ms-${ms._id}`,
          kind: 'milestone',
          title: `${ms.title} (${g.title})`,
          date: ms.targetDate,
          overdue: new Date(ms.targetDate) < now,
          color: '#6366F1',
          route: '/goals',
        });
      }
    }
  }
  for (const p of projects) {
    items.push({
      id: `tl-proj-${p._id}`,
      kind: 'project',
      title: p.title,
      date: p.targetDate,
      overdue: new Date(p.targetDate) < now,
      completionPercentage: p.completionPercentage,
      color: p.color || '#3B82F6',
      route: '/goals',
    });
  }

  items.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  return items.slice(0, 25);
}
