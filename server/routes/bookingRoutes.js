import { Router } from "express";
import {
  createBooking, getMyBookings, getProviderBookings, getBooking, updateBookingStatus,
} from "../controllers/bookingController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = Router();
router.use(protect);

router.post("/", authorize("customer"), createBooking);
router.get("/mine", authorize("customer"), getMyBookings);
router.get("/provider", authorize("provider"), getProviderBookings);
router.get("/:id", getBooking);
router.patch("/:id/status", authorize("customer", "provider"), updateBookingStatus);
export default router;
