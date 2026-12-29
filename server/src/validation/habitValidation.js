import { z } from 'zod';

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

export const createHabitSchema = z.object({
  title: z.string().trim().min(1, 'Habit title is required').max(120),
  description: z.string().max(1000).optional().default(''),
  categoryId: objectIdString.nullable().optional(),
  frequency: z.enum(['daily', 'weekly', 'custom']).optional().default('daily'),
  scheduleDays: z
    .array(z.number().int().min(0).max(6))
    .min(1, 'Select at least one day')
    .max(7)
    .optional()
    .default([0, 1, 2, 3, 4, 5, 6]),
  targetPerDay: z.number().int().min(1).max(100).optional().default(1),
  unit: z.string().trim().max(30).optional().default('times'),
  reminderTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:mm')
    .nullable()
    .optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid hex code').optional().default('#10B981'),
});

export const updateHabitSchema = createHabitSchema.partial().extend({
  isArchived: z.boolean().optional(),
});

export const toggleHabitSchema = z.object({
  dateKey: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'dateKey must be YYYY-MM-DD')
    .optional(),
  value: z.number().min(0).optional().default(1),
  notes: z.string().max(500).optional().default(''),
});
