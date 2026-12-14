import Category from "../models/Category.js";

export const createCategory = async (req, res) => {
  const { name, slug } = req.body ?? {};

  if (!name || !slug) {
    res.status(400);
    throw new Error("Name and slug are required");
  }

  const category = await Category.create({ name, slug });
  res.status(201).json({ success: true, data: category });
};

export const getCategories = async (req, res) => {
  const categories = await Category.find().sort({ name: 1 });
  res.json({ success: true, count: categories.length, data: categories });
};

export const getCategoryById = async (req, res) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    res.status(404);
    throw new Error("Category not found");
  }

  res.json({ success: true, data: category });
};
