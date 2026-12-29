import { Router } from 'express';
import * as habitController from '../controllers/habitController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createHabitSchema, toggleHabitSchema, updateHabitSchema } from '../validation/habitValidation.js';

const router = Router();
router.use(requireAuth);

router.get('/', habitController.list);
router.post('/', validate(createHabitSchema), habitController.create);
router.patch('/:id', validate(updateHabitSchema), habitController.update);
router.delete('/:id', habitController.remove);
router.post('/:id/toggle', validate(toggleHabitSchema), habitController.toggle);

export default router;
