import { z } from 'zod';

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

export const startFocusSchema = z.object({
  taskId: objectIdString.nullable().optional(),
  categoryId: objectIdString.nullable().optional(),
  label: z.string().trim().max(120).optional().default(''),
  notes: z.string().max(1000).optional().default(''),
});

export const finishFocusSchema = z.object({
  notes: z.string().max(1000).optional(),
  taskId: objectIdString.nullable().optional(),
  categoryId: objectIdString.nullable().optional(),
  label: z.string().trim().max(120).optional(),
});

export const assignFocusSchema = z.object({
  taskId: objectIdString.nullable().optional(),
  categoryId: objectIdString.nullable().optional(),
  label: z.string().trim().max(120).optional(),
});

export const manualFocusSchema = z.object({
  taskId: objectIdString.nullable().optional(),
  categoryId: objectIdString.nullable().optional(),
  label: z.string().trim().max(120).optional().default(''),
  notes: z.string().max(1000).optional().default(''),
  startedAt: z.string().datetime(),
  durationMinutes: z.number().min(1, 'Duration must be at least 1 minute').max(1440, 'Max 24 hours per entry'),
});

export const analyticsQuerySchema = z.object({
  range: z.enum(['7d', '14d', '30d', '90d', 'custom']).optional().default('30d'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const calendarQuerySchema = z.object({
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});
