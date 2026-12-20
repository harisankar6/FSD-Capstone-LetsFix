import Category from "../models/Category.js";
import HttpError from "../utils/HttpError.js";

export const createCategory = async (req, res) => {
  const { name, slug } = req.body ?? {};
  if (!name || !slug) throw new HttpError(400, "Name and slug are required");
  const category = await Category.create({ name, slug });
  res.status(201).json({ success: true, data: category });
};

// Public sees active categories only; admins may pass ?all=true to see everything.
export const getCategories = async (req, res) => {
  const filter = req.user?.role === "admin" && req.query.all === "true" ? {} : { isActive: true };
  const categories = await Category.find(filter).sort({ name: 1 });
  res.json({ success: true, count: categories.length, data: categories });
};

export const getCategoryById = async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new HttpError(404, "Category not found");
  res.json({ success: true, data: category });
};

export const updateCategory = async (req, res) => {
  const { name, slug, isActive } = req.body ?? {};
  const category = await Category.findById(req.params.id);
  if (!category) throw new HttpError(404, "Category not found");
  if (name !== undefined) category.name = name;
  if (slug !== undefined) category.slug = slug;
  if (isActive !== undefined) category.isActive = Boolean(isActive);
  await category.save();
  res.json({ success: true, data: category });
};
