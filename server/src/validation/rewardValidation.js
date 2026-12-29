import { z } from 'zod';

export const createCustomRewardSchema = z.object({
  name: z.string().trim().min(1, 'Reward name is required').max(100),
  description: z.string().max(500).optional().default(''),
  coinCost: z.number().int().min(1, 'Cost must be at least 1 coin').max(100000),
  icon: z.string().trim().max(40).optional().default('gift'),
  isAvailable: z.boolean().optional().default(true),
});

export const updateCustomRewardSchema = createCustomRewardSchema.partial();

export const updateRewardRatesSchema = z.object({
  normalTaskXp: z.number().int().min(0).max(1000).optional(),
  highPriorityTaskXp: z.number().int().min(0).max(1000).optional(),
  dailyHabitXp: z.number().int().min(0).max(1000).optional(),
  weeklyGoalCoins: z.number().int().min(0).max(5000).optional(),
  monthlyGoalCoins: z.number().int().min(0).max(10000).optional(),
  sevenDayStreakCoins: z.number().int().min(0).max(5000).optional(),
});
