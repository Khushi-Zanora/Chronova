import { Router } from 'express';
import * as rewardController from '../controllers/rewardController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createCustomRewardSchema,
  updateCustomRewardSchema,
  updateRewardRatesSchema,
} from '../validation/rewardValidation.js';

const router = Router();
router.use(requireAuth);

router.get('/', rewardController.overview);
router.post('/shop', validate(createCustomRewardSchema), rewardController.createShopItem);
router.patch('/shop/:id', validate(updateCustomRewardSchema), rewardController.updateShopItem);
router.delete('/shop/:id', rewardController.deleteShopItem);
router.post('/shop/:id/redeem', rewardController.redeem);
router.patch('/rates', validate(updateRewardRatesSchema), rewardController.updateRates);

export default router;
