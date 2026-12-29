import {
  Achievement,
  CustomReward,
  FocusSession,
  Goal,
  Habit,
  Project,
  RewardTransaction,
  Task,
  User,
  UserAchievement,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { computeLevelInfo } from '../utils/productivityScore.js';

export const DEFAULT_ACHIEVEMENTS = [
  {
    code: 'first_task',
    title: 'First Step',
    description: 'Complete your first task in CHRONOVA.',
    icon: 'check-circle',
    criteriaType: 'tasks_completed',
    criteriaValue: 1,
    xpBonus: 25,
    coinBonus: 10,
  },
  {
    code: 'ten_tasks',
    title: 'Task Crusher',
    description: 'Complete 10 tasks.',
    icon: 'zap',
    criteriaType: 'tasks_completed',
    criteriaValue: 10,
    xpBonus: 50,
    coinBonus: 25,
  },
  {
    code: 'streak_7',
    title: 'Week Warrior',
    description: 'Maintain a 7-day habit streak.',
    icon: 'flame',
    criteriaType: 'streak_days',
    criteriaValue: 7,
    xpBonus: 50,
    coinBonus: 50,
  },
  {
    code: 'streak_30',
    title: 'Unstoppable Consistency',
    description: 'Maintain a 30-day habit streak.',
    icon: 'trophy',
    criteriaType: 'streak_days',
    criteriaValue: 30,
    xpBonus: 150,
    coinBonus: 150,
  },
  {
    code: 'first_project',
    title: 'Project Finisher',
    description: 'Complete your first project.',
    icon: 'folder-check',
    criteriaType: 'projects_completed',
    criteriaValue: 1,
    xpBonus: 100,
    coinBonus: 50,
  },
  {
    code: 'goal_achiever',
    title: 'Goal Achiever',
    description: 'Complete a long-term goal.',
    icon: 'target',
    criteriaType: 'weekly_target',
    criteriaValue: 1,
    xpBonus: 75,
    coinBonus: 100,
  },
  {
    code: 'focus_10h',
    title: 'Deep Worker',
    description: 'Log 10 total hours of focus time.',
    icon: 'clock',
    criteriaType: 'focus_hours',
    criteriaValue: 10,
    xpBonus: 75,
    coinBonus: 40,
  },
];

export async function ensureAchievementsSeeded() {
  const existingCount = await Achievement.countDocuments();
  if (existingCount >= DEFAULT_ACHIEVEMENTS.length) return;
  await Promise.all(
    DEFAULT_ACHIEVEMENTS.map((ach) =>
      Achievement.updateOne({ code: ach.code }, { $setOnInsert: ach }, { upsert: true })
    )
  );
}

/**
 * Idempotently awards XP or Coins using unique { userId, idempotencyKey }.
 * Returns null if already awarded for this key.
 */
export async function awardPoints({
  userId,
  currency,
  amount,
  reason,
  sourceType,
  sourceId = null,
  idempotencyKey,
}) {
  const safeAmount = Math.round(Number(amount) || 0);
  if (safeAmount <= 0) return null;

  if (idempotencyKey) {
    const existing = await RewardTransaction.findOne({ userId, idempotencyKey }).lean();
    if (existing) return null;
  }

  const field = currency === 'coins' ? 'gamification.coins' : 'gamification.xp';
  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $inc: { [field]: safeAmount } },
    { new: true }
  );
  if (!updatedUser) return null;

  if (currency === 'xp') {
    const lvlInfo = computeLevelInfo(updatedUser.gamification.xp);
    if (updatedUser.gamification.level !== lvlInfo.level) {
      updatedUser.gamification.level = lvlInfo.level;
      await updatedUser.save();
    }
  }

  const balanceAfter =
    currency === 'coins' ? updatedUser.gamification.coins : updatedUser.gamification.xp;

  try {
    return await RewardTransaction.create({
      userId,
      currency,
      amount: safeAmount,
      reason,
      sourceType,
      sourceId,
      idempotencyKey,
      balanceAfter,
    });
  } catch (err) {
    // Duplicate key race guard: roll back increment
    if (err.code === 11000) {
      await User.findByIdAndUpdate(userId, { $inc: { [field]: -safeAmount } });
      return null;
    }
    throw err;
  }
}

export async function awardTaskCompletion(userId, task) {
  const user = await User.findById(userId).select('preferences.rewardRates').lean();
  const rates = user?.preferences?.rewardRates || {};
  const isHigh = task.priority === 'high' || task.priority === 'urgent';
  const xp = isHigh ? (rates.highPriorityTaskXp ?? 20) : (rates.normalTaskXp ?? 10);

  const tx = await awardPoints({
    userId,
    currency: 'xp',
    amount: xp,
    reason: `Completed task: ${task.title}`,
    sourceType: 'task',
    sourceId: task._id,
    idempotencyKey: `task:${task._id}:complete`,
  });

  const unlocked = await evaluateAchievements(userId);
  return { transaction: tx, unlocked };
}

export async function awardHabitCompletion(userId, habit, dateKey) {
  const user = await User.findById(userId).select('preferences.rewardRates').lean();
  const rates = user?.preferences?.rewardRates || {};
  const xp = rates.dailyHabitXp ?? 15;

  const tx = await awardPoints({
    userId,
    currency: 'xp',
    amount: xp,
    reason: `Completed habit: ${habit.title}`,
    sourceType: 'habit',
    sourceId: habit._id,
    idempotencyKey: `habit:${habit._id}:${dateKey}`,
  });

  // 7-day streak bonus coins (idempotent per milestone)
  if (habit.currentStreak >= 7) {
    await awardPoints({
      userId,
      currency: 'coins',
      amount: rates.sevenDayStreakCoins ?? 50,
      reason: `7-day streak bonus: ${habit.title}`,
      sourceType: 'streak',
      sourceId: habit._id,
      idempotencyKey: `streak:${habit._id}:7d`,
    });
  }

  const unlocked = await evaluateAchievements(userId);
  return { transaction: tx, unlocked };
}

export async function awardGoalCompletion(userId, goal) {
  const user = await User.findById(userId).select('preferences.rewardRates').lean();
  const rates = user?.preferences?.rewardRates || {};
  const coins = rates.weeklyGoalCoins ?? 100;

  const tx = await awardPoints({
    userId,
    currency: 'coins',
    amount: coins,
    reason: `Completed goal: ${goal.title}`,
    sourceType: 'goal',
    sourceId: goal._id,
    idempotencyKey: `goal:${goal._id}:complete`,
  });

  const unlocked = await evaluateAchievements(userId);
  return { transaction: tx, unlocked };
}

export async function evaluateAchievements(userId) {
  await ensureAchievementsSeeded();

  const [
    allAchievements,
    existingLinks,
    tasksCompleted,
    projectsCompleted,
    goalsCompleted,
    bestHabit,
    focusAgg,
  ] = await Promise.all([
    Achievement.find().lean(),
    UserAchievement.find({ userId }).select('achievementId').lean(),
    Task.countDocuments({ userId, status: 'completed' }),
    Project.countDocuments({ userId, status: 'completed' }),
    Goal.countDocuments({ userId, status: 'completed' }),
    Habit.findOne({ userId }).sort({ longestStreak: -1 }).select('longestStreak').lean(),
    FocusSession.aggregate([
      { $match: { userId, status: 'completed' } },
      { $group: { _id: null, totalSec: { $sum: '$durationSeconds' } } },
    ]),
  ]);

  const unlockedSet = new Set(existingLinks.map((u) => u.achievementId.toString()));
  const bestStreak = bestHabit?.longestStreak || 0;
  const focusHours = (focusAgg[0]?.totalSec || 0) / 3600;

  const newlyUnlocked = [];
  for (const ach of allAchievements) {
    if (unlockedSet.has(ach._id.toString())) continue;
    let met = false;
    if (ach.criteriaType === 'tasks_completed') met = tasksCompleted >= ach.criteriaValue;
    else if (ach.criteriaType === 'projects_completed') met = projectsCompleted >= ach.criteriaValue;
    else if (ach.criteriaType === 'weekly_target') met = goalsCompleted >= ach.criteriaValue;
    else if (ach.criteriaType === 'streak_days') met = bestStreak >= ach.criteriaValue;
    else if (ach.criteriaType === 'focus_hours') met = focusHours >= ach.criteriaValue;

    if (met) {
      try {
        await UserAchievement.create({ userId, achievementId: ach._id });
        newlyUnlocked.push(ach);
        if (ach.xpBonus > 0) {
          await awardPoints({
            userId,
            currency: 'xp',
            amount: ach.xpBonus,
            reason: `Achievement unlocked: ${ach.title}`,
            sourceType: 'achievement',
            sourceId: ach._id,
            idempotencyKey: `ach:${ach.code}:xp`,
          });
        }
        if (ach.coinBonus > 0) {
          await awardPoints({
            userId,
            currency: 'coins',
            amount: ach.coinBonus,
            reason: `Achievement bonus: ${ach.title}`,
            sourceType: 'achievement',
            sourceId: ach._id,
            idempotencyKey: `ach:${ach.code}:coins`,
          });
        }
      } catch (err) {
        if (err.code !== 11000) throw err;
      }
    }
  }
  return newlyUnlocked;
}

export async function getRewardsOverview(userId) {
  await ensureAchievementsSeeded();

  const [user, achievements, userAchievements, shopItems, transactions] = await Promise.all([
    User.findById(userId).lean(),
    Achievement.find().sort({ criteriaType: 1, criteriaValue: 1 }).lean(),
    UserAchievement.find({ userId }).lean(),
    CustomReward.find({ userId }).sort({ createdAt: -1 }).lean(),
    RewardTransaction.find({ userId }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);

  const unlockedMap = new Map(
    userAchievements.map((ua) => [ua.achievementId.toString(), ua.unlockedAt])
  );

  const xp = user?.gamification?.xp || 0;
  const coins = user?.gamification?.coins || 0;

  return {
    summary: {
      xp,
      coins,
      currentStreak: user?.gamification?.currentStreak || 0,
      longestStreak: user?.gamification?.longestStreak || 0,
      levelInfo: computeLevelInfo(xp),
      achievementsUnlocked: userAchievements.length,
      achievementsTotal: achievements.length,
    },
    rewardRates: user?.preferences?.rewardRates || {
      normalTaskXp: 10,
      highPriorityTaskXp: 20,
      dailyHabitXp: 15,
      weeklyGoalCoins: 100,
      monthlyGoalCoins: 300,
      sevenDayStreakCoins: 50,
    },
    achievements: achievements.map((a) => ({
      id: a._id.toString(),
      code: a.code,
      title: a.title,
      description: a.description,
      icon: a.icon,
      criteriaType: a.criteriaType,
      criteriaValue: a.criteriaValue,
      xpBonus: a.xpBonus,
      coinBonus: a.coinBonus,
      unlocked: unlockedMap.has(a._id.toString()),
      unlockedAt: unlockedMap.get(a._id.toString()) || null,
    })),
    shopItems: shopItems.map((item) => ({
      ...item,
      id: item._id.toString(),
      _id: undefined,
      __v: undefined,
    })),
    transactions: transactions.map((t) => ({
      ...t,
      id: t._id.toString(),
      _id: undefined,
      __v: undefined,
    })),
  };
}

export async function createCustomReward(userId, payload) {
  return CustomReward.create({ ...payload, userId });
}

export async function updateCustomReward(userId, rewardId, payload) {
  const reward = await CustomReward.findOneAndUpdate(
    { _id: rewardId, userId },
    { $set: payload },
    { new: true, runValidators: true }
  );
  if (!reward) throw new ApiError(404, 'Reward not found', null, 'NOT_FOUND');
  return reward;
}

export async function deleteCustomReward(userId, rewardId) {
  const reward = await CustomReward.findOneAndDelete({ _id: rewardId, userId });
  if (!reward) throw new ApiError(404, 'Reward not found', null, 'NOT_FOUND');
  return reward;
}

/**
 * Atomic coin deduction prevents double-spending or negative balances
 * even under concurrent redemption requests.
 */
export async function redeemCustomReward(userId, rewardId) {
  const reward = await CustomReward.findOne({ _id: rewardId, userId });
  if (!reward) throw new ApiError(404, 'Reward not found', null, 'NOT_FOUND');
  if (!reward.isAvailable) {
    throw new ApiError(400, 'This reward is currently unavailable', null, 'REWARD_UNAVAILABLE');
  }

  const updatedUser = await User.findOneAndUpdate(
    { _id: userId, 'gamification.coins': { $gte: reward.coinCost } },
    { $inc: { 'gamification.coins': -reward.coinCost } },
    { new: true }
  );

  if (!updatedUser) {
    throw new ApiError(
      400,
      `Insufficient coins. You need ${reward.coinCost} coins to redeem "${reward.name}".`,
      null,
      'INSUFFICIENT_COINS'
    );
  }

  reward.redemptionCount = (reward.redemptionCount || 0) + 1;
  await reward.save();

  const transaction = await RewardTransaction.create({
    userId,
    currency: 'coins',
    amount: -reward.coinCost,
    reason: `Redeemed reward: ${reward.name}`,
    sourceType: 'reward_redemption',
    sourceId: reward._id,
    balanceAfter: updatedUser.gamification.coins,
  });

  return {
    reward,
    transaction,
    coinsRemaining: updatedUser.gamification.coins,
  };
}

export async function updateRewardRates(userId, rates) {
  const setFields = {};
  for (const [k, v] of Object.entries(rates)) {
    setFields[`preferences.rewardRates.${k}`] = v;
  }
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: setFields },
    { new: true, runValidators: true }
  );
  if (!user) throw new ApiError(404, 'User not found', null, 'NOT_FOUND');
  return user.preferences.rewardRates;
}
