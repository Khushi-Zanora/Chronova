/**
 * Computes CHRONOVA productivity score out of 100 fairly.
 * When a user has no planned commitment in a component (e.g., rest day or no tasks yet),
 * that component is excluded from the denominator and active weights are normalized.
 * If there are no active commitments at all, returns null (score pending, no unfair penalty).
 */
export const DEFAULT_SCORE_WEIGHTS = {
  tasks: 40,
  focus: 30,
  habits: 20,
  deadlines: 10,
};

export function calculateProductivityScore({
  tasksCompleted = 0,
  tasksTotal = 0,
  focusMinutes = 0,
  focusTargetMinutes = 0,
  habitsCompleted = 0,
  habitsTotal = 0,
  deadlinesOnTime = 0,
  deadlinesTotal = 0,
  isRestDay = false,
  weights = DEFAULT_SCORE_WEIGHTS,
}) {
  const components = {
    tasks: {
      weight: weights.tasks ?? DEFAULT_SCORE_WEIGHTS.tasks,
      ratio: tasksTotal > 0 ? Math.min(1, tasksCompleted / tasksTotal) : null,
      completed: tasksCompleted,
      total: tasksTotal,
    },
    focus: {
      weight: weights.focus ?? DEFAULT_SCORE_WEIGHTS.focus,
      ratio:
        !isRestDay && focusTargetMinutes > 0
          ? Math.min(1, focusMinutes / focusTargetMinutes)
          : focusMinutes > 0 && focusTargetMinutes > 0
            ? Math.min(1, focusMinutes / focusTargetMinutes)
            : null,
      completed: focusMinutes,
      total: focusTargetMinutes,
    },
    habits: {
      weight: weights.habits ?? DEFAULT_SCORE_WEIGHTS.habits,
      ratio: habitsTotal > 0 ? Math.min(1, habitsCompleted / habitsTotal) : null,
      completed: habitsCompleted,
      total: habitsTotal,
    },
    deadlines: {
      weight: weights.deadlines ?? DEFAULT_SCORE_WEIGHTS.deadlines,
      ratio: deadlinesTotal > 0 ? Math.min(1, deadlinesOnTime / deadlinesTotal) : null,
      completed: deadlinesOnTime,
      total: deadlinesTotal,
    },
  };

  if (isRestDay && tasksTotal === 0 && habitsTotal === 0 && deadlinesTotal === 0 && focusMinutes === 0) {
    return {
      score: null,
      isRestDay: true,
      hasCommitments: false,
      activeWeightTotal: 0,
      components: formatComponents(components),
    };
  }

  let activeWeightTotal = 0;
  let weightedSum = 0;

  for (const key of Object.keys(components)) {
    const comp = components[key];
    if (comp.ratio !== null && comp.weight > 0) {
      activeWeightTotal += comp.weight;
      weightedSum += comp.ratio * comp.weight;
    }
  }

  const score = activeWeightTotal > 0 ? Math.round((weightedSum / activeWeightTotal) * 100) : null;

  return {
    score,
    isRestDay,
    hasCommitments: activeWeightTotal > 0,
    activeWeightTotal,
    components: formatComponents(components),
  };
}

function formatComponents(components) {
  const result = {};
  for (const [key, comp] of Object.entries(components)) {
    result[key] = {
      weight: comp.weight,
      percentage: comp.ratio !== null ? Math.round(comp.ratio * 100) : null,
      completed: comp.completed,
      total: comp.total,
      active: comp.ratio !== null,
    };
  }
  return result;
}

export const LEVEL_THRESHOLDS = [
  { level: 1, name: 'Beginner', minXp: 0, maxXp: 250 },
  { level: 2, name: 'Consistent Performer', minXp: 250, maxXp: 750 },
  { level: 3, name: 'Focus Explorer', minXp: 750, maxXp: 1500 },
  { level: 4, name: 'Productivity Pro', minXp: 1500, maxXp: 3000 },
  { level: 5, name: 'Productivity Master', minXp: 3000, maxXp: 6000 },
];

export function computeLevelInfo(xp = 0) {
  const safeXp = Math.max(0, Math.floor(xp));
  let current = LEVEL_THRESHOLDS[0];
  for (const tier of LEVEL_THRESHOLDS) {
    if (safeXp >= tier.minXp) {
      current = tier;
    }
  }
  const nextTier = LEVEL_THRESHOLDS.find((t) => t.level === current.level + 1) || null;
  if (!nextTier) {
    return {
      level: current.level,
      title: current.name,
      currentXp: safeXp,
      xpIntoLevel: safeXp - current.minXp,
      xpForNextLevel: null,
      progressPercentage: 100,
    };
  }
  const span = nextTier.minXp - current.minXp;
  const into = safeXp - current.minXp;
  return {
    level: current.level,
    title: current.name,
    currentXp: safeXp,
    xpIntoLevel: into,
    xpForNextLevel: span,
    progressPercentage: Math.min(100, Math.round((into / span) * 100)),
  };
}
