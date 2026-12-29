import { z } from 'zod';

export const generatePlanSchema = z.object({
  type: z.enum([
    'daily_schedule',
    'weekly_plan',
    'overload_resolution',
    'deadline_risk',
    'prioritization',
    'weekly_summary',
  ]),
  notes: z.string().max(1000).optional().default(''),
});

export const editRecommendationSchema = z.object({
  suggestedPlan: z.any(),
  rationale: z.string().max(4000).optional(),
});

export const applyRecommendationSchema = z.object({
  changes: z
    .array(
      z.object({
        taskId: z.string().regex(/^[0-9a-fA-F]{24}$/),
        deadline: z.string().datetime().nullable().optional(),
        priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
        estimatedMinutes: z.number().min(0).max(100000).optional(),
      })
    )
    .optional()
    .default([]),
});
