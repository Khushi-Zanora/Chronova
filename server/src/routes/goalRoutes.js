import { Router } from 'express';
import * as goalController from '../controllers/goalController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  addMilestoneSchema,
  createGoalSchema,
  updateGoalSchema,
  updateMilestoneSchema,
} from '../validation/goalValidation.js';

const router = Router();
router.use(requireAuth);

router.get('/', goalController.list);
router.post('/', validate(createGoalSchema), goalController.create);
router.patch('/:id', validate(updateGoalSchema), goalController.update);
router.delete('/:id', goalController.remove);

router.post('/:id/milestones', validate(addMilestoneSchema), goalController.addMilestone);
router.patch('/:id/milestones/:milestoneId', validate(updateMilestoneSchema), goalController.updateMilestone);
router.delete('/:id/milestones/:milestoneId', goalController.removeMilestone);

export default router;
