import { Router } from 'express';
import * as notificationController from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', notificationController.list);
router.post('/scan', notificationController.scan);
router.post('/read-all', notificationController.readAll);
router.patch('/:id/read', notificationController.read);
router.delete('/:id', notificationController.remove);

export default router;
