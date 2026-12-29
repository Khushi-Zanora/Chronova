import mongoose from 'mongoose';

const habitSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 1000 },
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'custom'],
      default: 'daily',
    },
    scheduleDays: {
      type: [Number],
      default: [0, 1, 2, 3, 4, 5, 6],
    },
    targetPerDay: { type: Number, default: 1, min: 1 },
    unit: { type: String, default: 'times', maxlength: 30 },
    reminderTime: { type: String, default: null },
    color: { type: String, default: '#10B981' },
    currentStreak: { type: Number, default: 0, min: 0 },
    longestStreak: { type: Number, default: 0, min: 0 },
    isArchived: { type: Boolean, default: false },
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

habitSchema.index({ userId: 1, isArchived: 1 });

export const Habit = mongoose.model('Habit', habitSchema);
