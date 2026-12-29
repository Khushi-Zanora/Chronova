import { Router } from 'express';
import * as taskController from '../controllers/taskController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  addSubtaskSchema,
  createTaskSchema,
  taskQuerySchema,
  toggleSubtaskSchema,
  updateTaskSchema,
} from '../validation/taskValidation.js';

const router = Router();
router.use(requireAuth);

router.get('/', validate(taskQuerySchema, 'query'), taskController.list);
router.post('/', validate(createTaskSchema), taskController.create);
router.get('/:id', taskController.getOne);
router.patch('/:id', validate(updateTaskSchema), taskController.update);
router.post('/:id/complete', taskController.complete);
router.post('/:id/reopen', taskController.reopen);
router.delete('/:id', taskController.remove);

router.post('/:id/subtasks', validate(addSubtaskSchema), taskController.addSubtask);
router.patch('/:id/subtasks/:subtaskId', validate(toggleSubtaskSchema), taskController.updateSubtask);
router.delete('/:id/subtasks/:subtaskId', taskController.removeSubtask);

export default router;
