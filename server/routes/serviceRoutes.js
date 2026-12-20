import { Router } from "express";
import {
  searchServices, getService, getMyServices, createService, updateService, deleteService,
} from "../controllers/serviceController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/", searchServices);
router.get("/mine", protect, authorize("provider"), getMyServices); // before "/:id"
router.post("/", protect, authorize("provider"), createService);
router.get("/:id", getService);
router.put("/:id", protect, authorize("provider"), updateService);
router.delete("/:id", protect, authorize("provider"), deleteService);
export default router;
