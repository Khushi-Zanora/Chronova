import mongoose from 'mongoose';

const achievementSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, maxlength: 100 },
    description: { type: String, required: true, maxlength: 300 },
    icon: { type: String, default: 'award' },
    criteriaType: {
      type: String,
      enum: ['tasks_completed', 'streak_days', 'projects_completed', 'weekly_target', 'monthly_target', 'focus_hours'],
      required: true,
    },
    criteriaValue: { type: Number, required: true, min: 1 },
    xpBonus: { type: Number, default: 0, min: 0 },
    coinBonus: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

export const Achievement = mongoose.model('Achievement', achievementSchema);
