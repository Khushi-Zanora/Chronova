import mongoose from 'mongoose';

const subtaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    isCompleted: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { _id: true }
);

const taskSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Goal',
      default: null,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: 200,
    },
    description: { type: String, default: '', maxlength: 2000 },
    notes: { type: String, default: '', maxlength: 4000 },
    taskType: {
      type: String,
      enum: ['deadline', 'recurring', 'goal', 'project', 'one_time'],
      default: 'one_time',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'completed', 'cancelled'],
      default: 'todo',
    },
    startDate: { type: Date, default: null },
    deadline: { type: Date, default: null },
    estimatedMinutes: { type: Number, default: 0, min: 0 },
    actualMinutes: { type: Number, default: 0, min: 0 },
    completionPercentage: { type: Number, default: 0, min: 0, max: 100 },
    subtasks: { type: [subtaskSchema], default: [] },
    dependencies: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Task' }],
    recurrence: {
      enabled: { type: Boolean, default: false },
      frequency: { type: String, enum: ['daily', 'weekly', 'monthly', 'custom'], default: 'daily' },
      interval: { type: Number, default: 1, min: 1 },
      daysOfWeek: { type: [Number], default: [] },
      endDate: { type: Date, default: null },
    },
    reminder: {
      enabled: { type: Boolean, default: false },
      minutesBefore: { type: Number, default: 60, min: 0 },
      customAt: { type: Date, default: null },
    },
    completedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

taskSchema.index({ userId: 1, status: 1, deadline: 1 });
taskSchema.index({ userId: 1, projectId: 1 });
taskSchema.index({ userId: 1, goalId: 1 });

export const Task = mongoose.model('Task', taskSchema);
