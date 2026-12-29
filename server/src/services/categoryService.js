import { Category } from '../models/Category.js';
import { ApiError } from '../utils/ApiError.js';

export async function listCategories(userId) {
  return Category.find({ userId }).sort({ name: 1 });
}

export async function createCategory(userId, data) {
  return Category.create({ ...data, userId, isDefault: false });
}

export async function updateCategory(userId, categoryId, data) {
  const category = await Category.findOneAndUpdate(
    { _id: categoryId, userId },
    { $set: data },
    { new: true, runValidators: true }
  );
  if (!category) {
    throw new ApiError(404, 'Category not found', null, 'NOT_FOUND');
  }
  return category;
}

export async function deleteCategory(userId, categoryId) {
  const category = await Category.findOneAndDelete({ _id: categoryId, userId });
  if (!category) {
    throw new ApiError(404, 'Category not found', null, 'NOT_FOUND');
  }
  return category;
}
