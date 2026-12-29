import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80, 'Name is too long'),
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long')
    .regex(/[A-Za-z]/, 'Password must include at least one letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
  timezone: z.string().trim().min(1).max(64).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  avatarUrl: z.string().trim().max(500).optional(),
});

export const updatePreferencesSchema = z.object({
  theme: z.enum(['dark', 'light', 'system']).optional(),
  dailyFocusTargetMinutes: z.number().int().min(15).max(960).optional(),
  workDays: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
  defaultDateRange: z.enum(['7d', '14d', '30d', '90d']).optional(),
  scoreWeights: z
    .object({
      tasks: z.number().min(0).max(100),
      focus: z.number().min(0).max(100),
      habits: z.number().min(0).max(100),
      deadlines: z.number().min(0).max(100),
    })
    .refine((w) => w.tasks + w.focus + w.habits + w.deadlines === 100, {
      message: 'Score weights must add up to 100',
    })
    .optional(),
  dashboardWidgets: z
    .object({
      overviewCards: z.boolean().optional(),
      countdownCenter: z.boolean().optional(),
      todaysFocus: z.boolean().optional(),
      productivityScore: z.boolean().optional(),
      focusAnalytics: z.boolean().optional(),
      taskDistribution: z.boolean().optional(),
      goalProgress: z.boolean().optional(),
      rewardOverview: z.boolean().optional(),
    })
    .optional(),
  notifications: z
    .object({
      inApp: z.boolean().optional(),
      browser: z.boolean().optional(),
      deadlineReminders: z.boolean().optional(),
      habitReminders: z.boolean().optional(),
      focusReminders: z.boolean().optional(),
      weeklySummary: z.boolean().optional(),
      dailyReminderTime: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:mm')
        .optional(),
    })
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include at least one letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
});
