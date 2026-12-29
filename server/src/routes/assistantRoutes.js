import { Router } from 'express';
import * as assistantController from '../controllers/assistantController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  applyRecommendationSchema,
  editRecommendationSchema,
  generatePlanSchema,
} from '../validation/assistantValidation.js';

const router = Router();
router.use(requireAuth);

router.get('/status', assistantController.status);
router.post('/generate', validate(generatePlanSchema), assistantController.generate);
router.patch('/recommendations/:id', validate(editRecommendationSchema), assistantController.edit);
router.post('/recommendations/:id/reject', assistantController.reject);
router.post('/recommendations/:id/apply', validate(applyRecommendationSchema), assistantController.apply);

export default router;
