import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { getRefreshCookieOptions } from '../services/tokenService.js';
import * as authService from '../services/authService.js';

export const register = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.registerUser(
    req.body,
    req.headers['user-agent']
  );

  res.cookie('chronova_rt', refreshToken, getRefreshCookieOptions());

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account created successfully',
    data: { user, accessToken },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.loginUser(
    req.body,
    req.headers['user-agent']
  );

  res.cookie('chronova_rt', refreshToken, getRefreshCookieOptions());

  return sendSuccess(res, {
    message: 'Signed in successfully',
    data: { user, accessToken },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.chronova_rt;
  const { user, accessToken, refreshToken } = await authService.refreshUserSession(
    incomingToken,
    req.headers['user-agent']
  );

  res.cookie('chronova_rt', refreshToken, getRefreshCookieOptions());

  return sendSuccess(res, {
    message: 'Session refreshed',
    data: { user, accessToken },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.chronova_rt;
  await authService.logoutUser(incomingToken);

  res.clearCookie('chronova_rt', { path: '/api/auth' });

  return sendSuccess(res, {
    message: 'Signed out successfully',
  });
});

export const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.userId);
  return sendSuccess(res, {
    data: { user },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.userId, req.body);
  return sendSuccess(res, {
    message: 'Profile updated successfully',
    data: { user },
  });
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const user = await authService.updatePreferences(req.userId, req.body);
  return sendSuccess(res, {
    message: 'Preferences updated successfully',
    data: { user },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword(
    req.userId,
    req.body.currentPassword,
    req.body.newPassword
  );
  res.clearCookie('chronova_rt', { path: '/api/auth' });
  return sendSuccess(res, {
    message: result.message,
  });
});
