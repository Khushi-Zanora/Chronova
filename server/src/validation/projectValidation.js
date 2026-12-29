import { z } from 'zod';

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

export const createProjectSchema = z.object({
  title: z.string().trim().min(1, 'Project title is required').max(160),
  description: z.string().max(2000).optional().default(''),
  goalId: objectIdString.nullable().optional(),
  categoryId: objectIdString.nullable().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid hex code').optional().default('#3B82F6'),
  startDate: z.string().datetime().nullable().optional(),
  targetDate: z.string().datetime().nullable().optional(),
  status: z.enum(['planning', 'active', 'on_hold', 'completed', 'archived']).optional().default('active'),
  estimatedMinutes: z.number().min(0).max(500000).optional().default(0),
});

export const updateProjectSchema = createProjectSchema.partial();
