import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import * as categoryService from '../services/categoryService.js';

export const list = asyncHandler(async (req, res) => {
  const categories = await categoryService.listCategories(req.userId);
  return sendSuccess(res, { data: { categories } });
});

export const create = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(req.userId, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Category created',
    data: { category },
  });
});

export const update = asyncHandler(async (req, res) => {
  const category = await categoryService.updateCategory(req.userId, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Category updated',
    data: { category },
  });
});

export const remove = asyncHandler(async (req, res) => {
  await categoryService.deleteCategory(req.userId, req.params.id);
  return sendSuccess(res, { message: 'Category deleted' });
});
