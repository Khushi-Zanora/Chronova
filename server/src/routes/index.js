import { Router } from 'express';
import authRoutes from './authRoutes.js';
import categoryRoutes from './categoryRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import taskRoutes from './taskRoutes.js';
import goalRoutes from './goalRoutes.js';
import projectRoutes from './projectRoutes.js';
import habitRoutes from './habitRoutes.js';
import focusRoutes from './focusRoutes.js';
import calendarRoutes from './calendarRoutes.js';
import analyticsRoutes from './analyticsRoutes.js';
import rewardRoutes from './rewardRoutes.js';
import assistantRoutes from './assistantRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import { getDBStatus } from '../config/db.js';
import { env } from '../config/env.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    service: 'chronova-api',
    status: 'ok',
    database: getDBStatus(),
    aiConfigured: Boolean(env.ai.apiKey),
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/tasks', taskRoutes);
router.use('/goals', goalRoutes);
router.use('/projects', projectRoutes);
router.use('/habits', habitRoutes);
router.use('/focus', focusRoutes);
router.use('/calendar', calendarRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/rewards', rewardRoutes);
router.use('/assistant', assistantRoutes);
router.use('/notifications', notificationRoutes);

export default router;
