import { Router } from 'express';
import * as focusController from '../controllers/focusController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  assignFocusSchema,
  finishFocusSchema,
  manualFocusSchema,
  startFocusSchema,
} from '../validation/focusValidation.js';

const router = Router();
router.use(requireAuth);

router.get('/', focusController.overview);
router.post('/start', validate(startFocusSchema), focusController.start);
router.post('/manual', validate(manualFocusSchema), focusController.manual);
router.post('/:id/pause', focusController.pause);
router.post('/:id/resume', focusController.resume);
router.post('/:id/finish', validate(finishFocusSchema), focusController.finish);
router.post('/:id/cancel', focusController.cancel);
router.patch('/:id/assign', validate(assignFocusSchema), focusController.assign);
router.delete('/:id', focusController.remove);

export default router;
