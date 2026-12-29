import mongoose from 'mongoose';

const aiRecommendationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['daily_schedule', 'weekly_plan', 'overload_resolution', 'deadline_risk', 'prioritization', 'weekly_summary'],
      required: true,
    },
    status: {
      type: String,
      enum: ['proposed', 'applied', 'edited', 'rejected'],
      default: 'proposed',
    },
    promptSummary: { type: String, default: '', maxlength: 500 },
    originalPlan: { type: mongoose.Schema.Types.Mixed, default: null },
    suggestedPlan: { type: mongoose.Schema.Types.Mixed, default: null },
    rationale: { type: String, default: '' },
    provider: { type: String, default: '' },
    model: { type: String, default: '' },
    appliedAt: { type: Date, default: null },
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

aiRecommendationSchema.index({ userId: 1, status: 1, createdAt: -1 });

export const AIRecommendation = mongoose.model('AIRecommendation', aiRecommendationSchema);
