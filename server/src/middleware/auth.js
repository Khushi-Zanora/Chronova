import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../services/tokenService.js';
import { User } from '../models/User.js';

export async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication required', null, 'AUTH_REQUIRED');
    }

    const token = header.slice(7).trim();
    if (!token) {
      throw new ApiError(401, 'Authentication token missing', null, 'AUTH_REQUIRED');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new ApiError(401, 'Invalid or expired access token', null, 'TOKEN_EXPIRED');
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      throw new ApiError(401, 'User account no longer exists', null, 'AUTH_REQUIRED');
    }

    req.user = user;
    req.userId = user._id;
    return next();
  } catch (err) {
    return next(err);
  }
}
