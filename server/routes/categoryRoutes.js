import { Router } from "express";
import {
  createCategory, getCategories, getCategoryById, updateCategory,
} from "../controllers/categoryController.js";
import { protect, authorize, optionalAuth } from "../middleware/authMiddleware.js";

const router = Router();
router.route("/").get(optionalAuth, getCategories).post(protect, authorize("admin"), createCategory);
router.route("/:id").get(getCategoryById).put(protect, authorize("admin"), updateCategory);
export default router;
