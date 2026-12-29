import { Router } from 'express';
import * as projectController from '../controllers/projectController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createProjectSchema, updateProjectSchema } from '../validation/projectValidation.js';

const router = Router();
router.use(requireAuth);

router.get('/', projectController.list);
router.post('/', validate(createProjectSchema), projectController.create);
router.patch('/:id', validate(updateProjectSchema), projectController.update);
router.delete('/:id', projectController.remove);

export default router;
