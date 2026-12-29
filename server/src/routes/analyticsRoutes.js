import { Router } from 'express';
import * as analyticsController from '../controllers/analyticsController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { analyticsQuerySchema } from '../validation/focusValidation.js';

const router = Router();
router.use(requireAuth);

router.get('/', validate(analyticsQuerySchema, 'query'), analyticsController.overview);
router.get('/export', analyticsController.exportData);

export default router;
