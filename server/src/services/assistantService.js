import { env } from '../config/env.js';
import {
  AIRecommendation,
  FocusSession,
  Goal,
  Habit,
  HabitCompletion,
  Task,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';

function formatDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isAiConfigured() {
  return Boolean(env.ai.apiKey && env.ai.apiKey.trim().length > 0);
}

/**
 * Deterministic, transparent snapshot computed strictly from real MongoDB data.
 * Never claims to be AI output.
 */
export async function buildUserProductivityContext(user) {
  const userId = user._id;
  const now = new Date();
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);
  const weekEnd = new Date(now.getTime() + 7 * 86400000);
  const weekStart = new Date(now.getTime() - 6 * 86400000);
  weekStart.setHours(0, 0, 0, 0);
  const todayKey = formatDateKey(now);

  const [pendingTasks, activeGoals, habits, completionsToday, weekFocus] = await Promise.all([
    Task.find({ userId, status: { $in: ['todo', 'in_progress'] } })
      .populate('categoryId', 'name')
      .sort({ deadline: 1 })
      .lean(),
    Goal.find({ userId, status: { $in: ['in_progress', 'not_started'] } }).lean(),
    Habit.find({ userId, isArchived: false }).lean(),
    HabitCompletion.find({ userId, dateKey: todayKey }).lean(),
    FocusSession.find({
      userId,
      status: 'completed',
      startedAt: { $gte: weekStart, $lte: todayEnd },
    }).lean(),
  ]);

  const availableDailyMinutes = user.preferences?.dailyFocusTargetMinutes || 480;
  const overdueTasks = pendingTasks.filter((t) => t.deadline && new Date(t.deadline) < now);
  const dueTodayTasks = pendingTasks.filter(
    (t) => t.deadline && new Date(t.deadline) >= now && new Date(t.deadline) <= todayEnd
  );
  const dueThisWeekTasks = pendingTasks.filter(
    (t) => t.deadline && new Date(t.deadline) >= now && new Date(t.deadline) <= weekEnd
  );

  // Today's scheduled load: due today + overdue tasks with estimated minutes
  const todayLoadTasks = [...overdueTasks, ...dueTodayTasks];
  const scheduledTodayMinutes = todayLoadTasks.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
  const overloadMinutes = Math.max(0, scheduledTodayMinutes - availableDailyMinutes);

  const completedHabitIds = new Set(completionsToday.map((c) => c.habitId.toString()));
  const dueHabitsToday = habits.filter(
    (h) => h.frequency === 'daily' || (h.scheduleDays || []).includes(now.getDay())
  );
  const remainingHabitsCount = dueHabitsToday.filter((h) => !completedHabitIds.has(h._id.toString())).length;

  const weekFocusMinutes = Math.round(
    weekFocus.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60
  );

  return {
    generatedAt: now.toISOString(),
    availableDailyMinutes,
    scheduledTodayMinutes,
    overloadMinutes,
    isOverloaded: overloadMinutes > 0,
    counts: {
      pendingTasks: pendingTasks.length,
      overdueTasks: overdueTasks.length,
      dueTodayTasks: dueTodayTasks.length,
      dueThisWeekTasks: dueThisWeekTasks.length,
      activeGoals: activeGoals.length,
      remainingHabitsToday: remainingHabitsCount,
      weekFocusMinutes,
    },
    overdue: overdueTasks.slice(0, 10).map((t) => ({
      id: t._id.toString(),
      title: t.title,
      priority: t.priority,
      deadline: t.deadline,
      estimatedMinutes: t.estimatedMinutes || 0,
      category: t.categoryId?.name || null,
    })),
    dueToday: dueTodayTasks.slice(0, 10).map((t) => ({
      id: t._id.toString(),
      title: t.title,
      priority: t.priority,
      deadline: t.deadline,
      estimatedMinutes: t.estimatedMinutes || 0,
      category: t.categoryId?.name || null,
    })),
    upcomingWeek: dueThisWeekTasks.slice(0, 15).map((t) => ({
      id: t._id.toString(),
      title: t.title,
      priority: t.priority,
      deadline: t.deadline,
      estimatedMinutes: t.estimatedMinutes || 0,
      category: t.categoryId?.name || null,
    })),
    activeGoals: activeGoals.slice(0, 8).map((g) => ({
      id: g._id.toString(),
      title: g.title,
      targetDate: g.targetDate,
      completionPercentage: g.completionPercentage || 0,
    })),
    habitsDueToday: dueHabitsToday.map((h) => ({
      title: h.title,
      completed: completedHabitIds.has(h._id.toString()),
      currentStreak: h.currentStreak || 0,
    })),
  };
}

export async function getAssistantStatus(user) {
  const [context, recommendations] = await Promise.all([
    buildUserProductivityContext(user),
    AIRecommendation.find({ userId: user._id }).sort({ createdAt: -1 }).limit(20).lean(),
  ]);

  return {
    ai: {
      configured: isAiConfigured(),
      provider: env.ai.provider || 'openai',
      model: env.ai.model || 'gpt-4o-mini',
    },
    context,
    recommendations: recommendations.map((r) => ({
      ...r,
      id: r._id.toString(),
      _id: undefined,
      __v: undefined,
    })),
  };
}

/**
 * Calls the configured server-side AI provider (OpenAI-compatible REST API).
 * Throws 503 if AI_API_KEY is not configured — NEVER fabricates responses.
 */
export async function generateRecommendation(user, { type, notes = '' }) {
  if (!isAiConfigured()) {
    throw new ApiError(
      503,
      'No external AI provider is configured. Set AI_API_KEY (and optionally AI_PROVIDER, AI_MODEL, AI_BASE_URL) in server/.env to enable AI-generated plans.',
      {
        setupRequired: true,
        requiredEnv: ['AI_API_KEY'],
        optionalEnv: ['AI_PROVIDER', 'AI_MODEL', 'AI_BASE_URL'],
      },
      'AI_NOT_CONFIGURED'
    );
  }

  const context = await buildUserProductivityContext(user);
  const baseUrl = (env.ai.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const endpoint = `${baseUrl}/chat/completions`;

  const systemPrompt = [
    'You are CHRONOVA AI, a practical personal productivity planner.',
    'Analyze the user JSON context carefully and return STRICT JSON matching this shape:',
    '{"summary":"string","rationale":"string","schedule":[{"timeBlock":"string","task":"string","minutes":number,"reason":"string"}],"proposedChanges":[{"taskId":"string","title":"string","deadline":"ISO string or null","priority":"low|medium|high|urgent","reason":"string"}]}',
    'Never invent taskIds that are not in the user context. Never claim changes have already been applied.',
  ].join(' ');

  const userPrompt = `Request type: ${type}\nUser notes: ${notes || 'None'}\nReal user context JSON:\n${JSON.stringify(context)}`;

  let aiResponse;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.ai.apiKey}`,
      },
      body: JSON.stringify({
        model: env.ai.model || 'gpt-4o-mini',
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new ApiError(
        502,
        `AI provider returned an error (${res.status}). Check your AI_API_KEY, AI_MODEL, or AI_BASE_URL.`,
        { providerStatus: res.status, detail: errText.slice(0, 300) },
        'AI_PROVIDER_ERROR'
      );
    }

    aiResponse = await res.json();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(
      502,
      `Failed to contact AI provider: ${err.message}`,
      null,
      'AI_NETWORK_ERROR'
    );
  }

  const rawContent = aiResponse?.choices?.[0]?.message?.content || '{}';
  let parsed;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    parsed = { summary: rawContent, rationale: 'Raw response returned by provider.', schedule: [], proposedChanges: [] };
  }

  const recommendation = await AIRecommendation.create({
    userId: user._id,
    type,
    status: 'proposed',
    promptSummary: notes || `${type.replace('_', ' ')} plan`,
    originalPlan: {
      scheduledTodayMinutes: context.scheduledTodayMinutes,
      availableDailyMinutes: context.availableDailyMinutes,
      overloadMinutes: context.overloadMinutes,
      overdue: context.overdue,
      dueToday: context.dueToday,
    },
    suggestedPlan: parsed,
    rationale: parsed.rationale || parsed.summary || '',
    provider: env.ai.provider || 'openai',
    model: env.ai.model || 'gpt-4o-mini',
  });

  return recommendation;
}

export async function editRecommendation(userId, recId, { suggestedPlan, rationale }) {
  const rec = await AIRecommendation.findOne({ _id: recId, userId });
  if (!rec) throw new ApiError(404, 'Recommendation not found', null, 'NOT_FOUND');
  if (rec.status === 'applied') {
    throw new ApiError(400, 'Cannot edit a recommendation that has already been applied', null, 'ALREADY_APPLIED');
  }
  rec.suggestedPlan = suggestedPlan;
  if (rationale !== undefined) rec.rationale = rationale;
  rec.status = 'edited';
  await rec.save();
  return rec;
}

export async function rejectRecommendation(userId, recId) {
  const rec = await AIRecommendation.findOne({ _id: recId, userId });
  if (!rec) throw new ApiError(404, 'Recommendation not found', null, 'NOT_FOUND');
  rec.status = 'rejected';
  await rec.save();
  return rec;
}

/**
 * Applies ONLY explicitly approved task changes after user confirmation.
 */
export async function applyRecommendation(userId, recId, { changes = [] } = {}) {
  const rec = await AIRecommendation.findOne({ _id: recId, userId });
  if (!rec) throw new ApiError(404, 'Recommendation not found', null, 'NOT_FOUND');
  if (rec.status === 'applied') {
    throw new ApiError(400, 'This recommendation was already applied', null, 'ALREADY_APPLIED');
  }

  const applied = [];
  for (const ch of changes) {
    const updateFields = {};
    if ('deadline' in ch) updateFields.deadline = ch.deadline ? new Date(ch.deadline) : null;
    if (ch.priority) updateFields.priority = ch.priority;
    if (ch.estimatedMinutes !== undefined) updateFields.estimatedMinutes = ch.estimatedMinutes;
    if (Object.keys(updateFields).length > 0) {
      const updated = await Task.findOneAndUpdate(
        { _id: ch.taskId, userId },
        { $set: updateFields },
        { new: true }
      );
      if (updated) applied.push(updated._id.toString());
    }
  }

  rec.status = 'applied';
  rec.appliedAt = new Date();
  await rec.save();

  return { recommendation: rec, appliedTaskIds: applied };
}
