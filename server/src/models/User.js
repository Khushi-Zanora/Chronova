import mongoose from 'mongoose';

const refreshTokenSubSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
    userAgent: { type: String, default: '' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    timezone: {
      type: String,
      default: 'UTC',
    },
    preferences: {
      theme: {
        type: String,
        enum: ['dark', 'light', 'system'],
        default: 'dark',
      },
      dailyFocusTargetMinutes: {
        type: Number,
        default: 480,
        min: 15,
        max: 960,
      },
      workDays: {
        type: [Number],
        default: [1, 2, 3, 4, 5],
        validate: {
          validator: (arr) => arr.every((d) => Number.isInteger(d) && d >= 0 && d <= 6),
          message: 'workDays must contain integers between 0 (Sun) and 6 (Sat)',
        },
      },
      defaultDateRange: {
        type: String,
        enum: ['7d', '14d', '30d', '90d'],
        default: '7d',
      },
      scoreWeights: {
        tasks: { type: Number, default: 40, min: 0, max: 100 },
        focus: { type: Number, default: 30, min: 0, max: 100 },
        habits: { type: Number, default: 20, min: 0, max: 100 },
        deadlines: { type: Number, default: 10, min: 0, max: 100 },
      },
      dashboardWidgets: {
        overviewCards: { type: Boolean, default: true },
        countdownCenter: { type: Boolean, default: true },
        todaysFocus: { type: Boolean, default: true },
        productivityScore: { type: Boolean, default: true },
        focusAnalytics: { type: Boolean, default: true },
        taskDistribution: { type: Boolean, default: true },
        goalProgress: { type: Boolean, default: true },
        rewardOverview: { type: Boolean, default: true },
      },
      notifications: {
        inApp: { type: Boolean, default: true },
        browser: { type: Boolean, default: false },
        deadlineReminders: { type: Boolean, default: true },
        habitReminders: { type: Boolean, default: true },
        focusReminders: { type: Boolean, default: true },
        weeklySummary: { type: Boolean, default: true },
        dailyReminderTime: { type: String, default: '09:00' },
      },
      rewardRates: {
        normalTaskXp: { type: Number, default: 10, min: 0 },
        highPriorityTaskXp: { type: Number, default: 20, min: 0 },
        dailyHabitXp: { type: Number, default: 15, min: 0 },
        weeklyGoalCoins: { type: Number, default: 100, min: 0 },
        monthlyGoalCoins: { type: Number, default: 300, min: 0 },
        sevenDayStreakCoins: { type: Number, default: 50, min: 0 },
      },
    },
    gamification: {
      xp: { type: Number, default: 0, min: 0 },
      coins: { type: Number, default: 0, min: 0 },
      level: { type: Number, default: 1, min: 1 },
      currentStreak: { type: Number, default: 0, min: 0 },
      longestStreak: { type: Number, default: 0, min: 0 },
      lastActiveDate: { type: String, default: null },
    },
    refreshTokens: {
      type: [refreshTokenSubSchema],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.refreshTokens;
        return ret;
      },
    },
  }
);

export const User = mongoose.model('User', userSchema);
