import mongoose from 'mongoose';

const focusSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    label: { type: String, default: '', maxlength: 120 },
    status: {
      type: String,
      enum: ['running', 'paused', 'completed', 'cancelled'],
      default: 'running',
    },
    startedAt: { type: Date, required: true, default: Date.now },
    pausedAt: { type: Date, default: null },
    totalPausedMs: { type: Number, default: 0, min: 0 },
    endedAt: { type: Date, default: null },
    durationSeconds: { type: Number, default: 0, min: 0 },
    isManual: { type: Boolean, default: false },
    needsAssignment: { type: Boolean, default: false },
    notes: { type: String, default: '', maxlength: 1000 },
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

focusSessionSchema.index({ userId: 1, startedAt: -1 });
focusSessionSchema.index({ userId: 1, status: 1 });

export const FocusSession = mongoose.model('FocusSession', focusSessionSchema);
