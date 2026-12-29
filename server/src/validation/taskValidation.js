import { z } from 'zod';

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

const subtaskInputSchema = z.object({
  _id: objectIdString.optional(),
  id: objectIdString.optional(),
  title: z.string().trim().min(1, 'Subtask title is required').max(160),
  isCompleted: z.boolean().optional().default(false),
});

const recurrenceSchema = z.object({
  enabled: z.boolean().optional().default(false),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'custom']).optional().default('daily'),
  interval: z.number().int().min(1).max(365).optional().default(1),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).optional().default([]),
  endDate: z.string().datetime().nullable().optional(),
});

const reminderSchema = z.object({
  enabled: z.boolean().optional().default(false),
  minutesBefore: z.number().int().min(0).max(43200).optional().default(60),
  customAt: z.string().datetime().nullable().optional(),
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(200),
  description: z.string().max(2000).optional().default(''),
  notes: z.string().max(4000).optional().default(''),
  categoryId: objectIdString.nullable().optional(),
  goalId: objectIdString.nullable().optional(),
  projectId: objectIdString.nullable().optional(),
  taskType: z.enum(['deadline', 'recurring', 'goal', 'project', 'one_time']).optional().default('one_time'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional().default('medium'),
  status: z.enum(['todo', 'in_progress', 'completed', 'cancelled']).optional().default('todo'),
  startDate: z.string().datetime().nullable().optional(),
  deadline: z.string().datetime().nullable().optional(),
  estimatedMinutes: z.number().min(0).max(100000).optional().default(0),
  actualMinutes: z.number().min(0).max(100000).optional().default(0),
  completionPercentage: z.number().min(0).max(100).optional(),
  subtasks: z.array(subtaskInputSchema).optional().default([]),
  dependencies: z.array(objectIdString).optional().default([]),
  recurrence: recurrenceSchema.optional(),
  reminder: reminderSchema.optional(),
});

export const updateTaskSchema = createTaskSchema.partial();

export const taskQuerySchema = z.object({
  status: z.enum(['all', 'todo', 'in_progress', 'completed', 'cancelled', 'overdue']).optional(),
  priority: z.enum(['all', 'low', 'medium', 'high', 'urgent']).optional(),
  taskType: z.enum(['all', 'deadline', 'recurring', 'goal', 'project', 'one_time']).optional(),
  categoryId: z.string().optional(),
  goalId: z.string().optional(),
  projectId: z.string().optional(),
  search: z.string().max(120).optional(),
  sortBy: z.enum(['deadline', 'priority', 'category', 'completion', 'createdAt', 'updatedAt']).optional(),
  sortDir: z.enum(['asc', 'desc']).optional(),
});

export const addSubtaskSchema = z.object({
  title: z.string().trim().min(1, 'Subtask title is required').max(160),
});

export const toggleSubtaskSchema = z.object({
  isCompleted: z.boolean().optional(),
  title: z.string().trim().min(1).max(160).optional(),
});
