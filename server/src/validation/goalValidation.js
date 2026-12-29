import { z } from 'zod';

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

const milestoneInputSchema = z.object({
  title: z.string().trim().min(1, 'Milestone title is required').max(160),
  targetDate: z.string().datetime().nullable().optional(),
  isCompleted: z.boolean().optional().default(false),
});

export const createGoalSchema = z.object({
  title: z.string().trim().min(1, 'Goal title is required').max(160),
  description: z.string().max(2000).optional().default(''),
  categoryId: objectIdString.nullable().optional(),
  startDate: z.string().datetime().nullable().optional(),
  targetDate: z.string().datetime().nullable().optional(),
  status: z.enum(['not_started', 'in_progress', 'completed', 'paused', 'archived']).optional().default('in_progress'),
  estimatedMinutes: z.number().min(0).max(500000).optional().default(0),
  milestones: z.array(milestoneInputSchema).optional().default([]),
});

export const updateGoalSchema = createGoalSchema.partial();

export const addMilestoneSchema = z.object({
  title: z.string().trim().min(1, 'Milestone title is required').max(160),
  targetDate: z.string().datetime().nullable().optional(),
});

export const updateMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  targetDate: z.string().datetime().nullable().optional(),
  isCompleted: z.boolean().optional(),
});
