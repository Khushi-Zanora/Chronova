import mongoose from 'mongoose';

const milestoneSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    targetDate: { type: Date, default: null },
    isCompleted: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { _id: true }
);

const goalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', maxlength: 2000 },
    startDate: { type: Date, default: Date.now },
    targetDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ['not_started', 'in_progress', 'completed', 'paused', 'archived'],
      default: 'in_progress',
    },
    milestones: { type: [milestoneSchema], default: [] },
    estimatedMinutes: { type: Number, default: 0, min: 0 },
    actualMinutes: { type: Number, default: 0, min: 0 },
    completionPercentage: { type: Number, default: 0, min: 0, max: 100 },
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

goalSchema.index({ userId: 1, status: 1, targetDate: 1 });

export const Goal = mongoose.model('Goal', goalSchema);
