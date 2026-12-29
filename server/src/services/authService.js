import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Category } from '../models/Category.js';
import { ApiError } from '../utils/ApiError.js';
import { computeLevelInfo } from '../utils/productivityScore.js';
import {
  getRefreshExpiryDate,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from './tokenService.js';

const DEFAULT_CATEGORIES = [
  { name: 'Development', color: '#7C3AED', icon: 'code', isDefault: true },
  { name: 'Learning', color: '#3B82F6', icon: 'book-open', isDefault: true },
  { name: 'Career', color: '#10B981', icon: 'briefcase', isDefault: true },
  { name: 'Personal', color: '#F59E0B', icon: 'user', isDefault: true },
  { name: 'Health', color: '#EC4899', icon: 'heart', isDefault: true },
];

const MAX_ACTIVE_SESSIONS = 5;

function serializeUser(userDoc) {
  const user = userDoc.toJSON ? userDoc.toJSON() : { ...userDoc };
  user.levelInfo = computeLevelInfo(user.gamification?.xp || 0);
  return user;
}

async function issueTokensForUser(user, userAgent = '') {
  const accessToken = signAccessToken(user._id);
  const refreshToken = signRefreshToken(user._id);
  const tokenHash = hashToken(refreshToken);

  const now = new Date();
  const nextEntry = {
    tokenHash,
    expiresAt: getRefreshExpiryDate(),
    createdAt: now,
    userAgent: String(userAgent || '').slice(0, 200),
  };

  // Prune expired entries atomically before appending the new token
  await User.updateOne(
    { _id: user._id },
    { $pull: { refreshTokens: { expiresAt: { $lte: now } } } }
  );

  // Atomic update avoids Mongoose optimistic-concurrency VersionError (HTTP 500)
  // when concurrent auth requests (e.g. /refresh + /login) touch the same user document.
  await User.updateOne(
    { _id: user._id },
    {
      $push: {
        refreshTokens: {
          $each: [nextEntry],
          $slice: -MAX_ACTIVE_SESSIONS,
        },
      },
    }
  );

  return { accessToken, refreshToken };
}

export async function registerUser({ name, email, password, timezone }, userAgent = '') {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists', null, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await User.create({
    name,
    email,
    passwordHash,
    timezone: timezone || 'UTC',
  });

  // Seed default personal categories
  await Category.insertMany(
    DEFAULT_CATEGORIES.map((cat) => ({ ...cat, userId: user._id })),
    { ordered: false }
  );

  const { accessToken, refreshToken } = await issueTokensForUser(user, userAgent);

  return {
    user: serializeUser(user),
    accessToken,
    refreshToken,
  };
}

export async function loginUser({ email, password }, userAgent = '') {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !user.passwordHash) {
    throw new ApiError(401, 'Invalid email or password', null, 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password', null, 'INVALID_CREDENTIALS');
  }

  const { accessToken, refreshToken } = await issueTokensForUser(user, userAgent);

  return {
    user: serializeUser(user),
    accessToken,
    refreshToken,
  };
}

export async function refreshUserSession(incomingRefreshToken, userAgent = '') {
  if (!incomingRefreshToken) {
    throw new ApiError(401, 'Refresh token missing', null, 'REFRESH_REQUIRED');
  }

  let payload;
  try {
    payload = verifyRefreshToken(incomingRefreshToken);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token', null, 'REFRESH_INVALID');
  }

  const incomingHash = hashToken(incomingRefreshToken);
  const now = new Date();

  // Atomically consume the matching valid refresh token (prevents race/VersionError)
  const user = await User.findOneAndUpdate(
    {
      _id: payload.sub,
      refreshTokens: {
        $elemMatch: {
          tokenHash: incomingHash,
          expiresAt: { $gt: now },
        },
      },
    },
    {
      $pull: { refreshTokens: { tokenHash: incomingHash } },
    },
    { new: true }
  );

  if (!user) {
    // Check if the user exists — if so, token was reused/revoked; clear sessions atomically
    const existingUser = await User.exists({ _id: payload.sub });
    if (!existingUser) {
      throw new ApiError(401, 'User account not found', null, 'AUTH_REQUIRED');
    }
    await User.updateOne({ _id: payload.sub }, { $set: { refreshTokens: [] } });
    throw new ApiError(401, 'Refresh session revoked. Please log in again.', null, 'REFRESH_REUSED');
  }

  const { accessToken, refreshToken } = await issueTokensForUser(user, userAgent);

  return {
    user: serializeUser(user),
    accessToken,
    refreshToken,
  };
}

export async function logoutUser(incomingRefreshToken) {
  if (!incomingRefreshToken) return;
  try {
    const payload = verifyRefreshToken(incomingRefreshToken);
    const incomingHash = hashToken(incomingRefreshToken);
    await User.updateOne(
      { _id: payload.sub },
      { $pull: { refreshTokens: { tokenHash: incomingHash } } }
    );
  } catch {
    // Ignore invalid/expired token on logout
  }
}

export async function getCurrentUser(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found', null, 'NOT_FOUND');
  }
  return serializeUser(user);
}

export async function updateProfile(userId, updates) {
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!user) {
    throw new ApiError(404, 'User not found', null, 'NOT_FOUND');
  }
  return serializeUser(user);
}

export async function updatePreferences(userId, prefs) {
  const setFields = {};
  if (prefs.theme !== undefined) setFields['preferences.theme'] = prefs.theme;
  if (prefs.dailyFocusTargetMinutes !== undefined) {
    setFields['preferences.dailyFocusTargetMinutes'] = prefs.dailyFocusTargetMinutes;
  }
  if (prefs.workDays !== undefined) setFields['preferences.workDays'] = prefs.workDays;
  if (prefs.defaultDateRange !== undefined) {
    setFields['preferences.defaultDateRange'] = prefs.defaultDateRange;
  }
  if (prefs.scoreWeights) {
    for (const [k, v] of Object.entries(prefs.scoreWeights)) {
      setFields[`preferences.scoreWeights.${k}`] = v;
    }
  }
  if (prefs.dashboardWidgets) {
    for (const [k, v] of Object.entries(prefs.dashboardWidgets)) {
      setFields[`preferences.dashboardWidgets.${k}`] = v;
    }
  }
  if (prefs.notifications) {
    for (const [k, v] of Object.entries(prefs.notifications)) {
      setFields[`preferences.notifications.${k}`] = v;
    }
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: setFields },
    { new: true, runValidators: true }
  );
  if (!user) {
    throw new ApiError(404, 'User not found', null, 'NOT_FOUND');
  }
  return serializeUser(user);
}

export async function changePassword(userId, currentPassword, newPassword) {
  const user = await User.findById(userId).select('+passwordHash +refreshTokens');
  if (!user) {
    throw new ApiError(404, 'User not found', null, 'NOT_FOUND');
  }

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect', null, 'WRONG_PASSWORD');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.refreshTokens = [];
  await user.save();

  return { message: 'Password updated successfully. Please sign in again on other devices.' };
}
