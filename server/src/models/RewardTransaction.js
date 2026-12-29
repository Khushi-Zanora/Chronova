import mongoose from 'mongoose';

const rewardTransactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    currency: { type: String, enum: ['xp', 'coins'], required: true },
    amount: { type: Number, required: true },
    reason: { type: String, required: true, maxlength: 200 },
    sourceType: {
      type: String,
      enum: ['task', 'habit', 'goal', 'streak', 'achievement', 'reward_redemption', 'adjustment'],
      required: true,
    },
    sourceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    idempotencyKey: { type: String, default: undefined },
    balanceAfter: { type: Number, required: true, min: 0 },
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

rewardTransactionSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
rewardTransactionSchema.index({ userId: 1, createdAt: -1 });

export const RewardTransaction = mongoose.model('RewardTransaction', rewardTransactionSchema);
