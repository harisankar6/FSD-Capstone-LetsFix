import { Router } from "express";
import {
  getStats, getUsers, setUserActive, getProviders, reviewProvider,
  getAllServices, setServiceActive, getAllBookings,
} from "../controllers/adminController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = Router();
router.use(protect, authorize("admin"));

router.get("/stats", getStats);
router.get("/users", getUsers);
router.patch("/users/:id/active", setUserActive);
router.get("/providers", getProviders);
router.patch("/providers/:id/verification", reviewProvider);
router.get("/services", getAllServices);
router.patch("/services/:id/active", setServiceActive);
router.get("/bookings", getAllBookings);
export default router;
