import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import * as rewardService from '../services/rewardService.js';

export const overview = asyncHandler(async (req, res) => {
  const data = await rewardService.getRewardsOverview(req.userId);
  return sendSuccess(res, { data });
});

export const createShopItem = asyncHandler(async (req, res) => {
  const reward = await rewardService.createCustomReward(req.userId, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Custom reward created', data: { reward } });
});

export const updateShopItem = asyncHandler(async (req, res) => {
  const reward = await rewardService.updateCustomReward(req.userId, req.params.id, req.body);
  return sendSuccess(res, { message: 'Custom reward updated', data: { reward } });
});

export const deleteShopItem = asyncHandler(async (req, res) => {
  await rewardService.deleteCustomReward(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Custom reward deleted' });
});

export const redeem = asyncHandler(async (req, res) => {
  const result = await rewardService.redeemCustomReward(req.userId, req.params.id);
  return sendSuccess(res, { message: `Redeemed "${result.reward.name}"!`, data: result });
});

export const updateRates = asyncHandler(async (req, res) => {
  const rewardRates = await rewardService.updateRewardRates(req.userId, req.body);
  return sendSuccess(res, { message: 'Reward rates updated', data: { rewardRates } });
});
