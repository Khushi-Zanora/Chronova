import mongoose from 'mongoose';

const habitCompletionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    habitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Habit', required: true, index: true },
    dateKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'dateKey must be in YYYY-MM-DD format'],
    },
    value: { type: Number, default: 1, min: 0 },
    notes: { type: String, default: '', maxlength: 500 },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

habitCompletionSchema.index({ userId: 1, habitId: 1, dateKey: 1 }, { unique: true });

export const HabitCompletion = mongoose.model('HabitCompletion', habitCompletionSchema);
