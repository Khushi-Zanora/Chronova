import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['deadline', 'habit', 'focus', 'overdue', 'reward', 'achievement', 'weekly_summary', 'system'],
      default: 'system',
    },
    title: { type: String, required: true, maxlength: 140 },
    message: { type: String, required: true, maxlength: 600 },
    relatedType: { type: String, default: null },
    relatedId: { type: mongoose.Schema.Types.ObjectId, default: null },
    scheduledFor: { type: Date, default: null },
    sentAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
    channels: {
      inApp: { type: Boolean, default: true },
      browser: { type: Boolean, default: false },
    },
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

notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ scheduledFor: 1, sentAt: 1 });

export const Notification = mongoose.model('Notification', notificationSchema);
