import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updatePreferencesSchema,
  updateProfileSchema,
} from '../validation/authValidation.js';

const router = Router();

router.post('/register', authRateLimiter, validate(registerSchema), authController.register);
router.post('/login', authRateLimiter, validate(loginSchema), authController.login);
router.post('/refresh', authRateLimiter, authController.refresh);
router.post('/logout', authController.logout);

router.get('/me', requireAuth, authController.me);
router.patch('/profile', requireAuth, validate(updateProfileSchema), authController.updateProfile);
router.patch('/preferences', requireAuth, validate(updatePreferencesSchema), authController.updatePreferences);
router.patch('/password', requireAuth, validate(changePasswordSchema), authController.changePassword);

export default router;
