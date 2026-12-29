import mongoose from 'mongoose';

const customRewardSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: '', maxlength: 500 },
    coinCost: { type: Number, required: true, min: 1 },
    icon: { type: String, default: 'gift', maxlength: 40 },
    imageUrl: { type: String, default: '' },
    isAvailable: { type: Boolean, default: true },
    redemptionCount: { type: Number, default: 0, min: 0 },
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

customRewardSchema.index({ userId: 1, isAvailable: 1 });

export const CustomReward = mongoose.model('CustomReward', customRewardSchema);
