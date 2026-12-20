import Review from "../models/Review.js";
import Booking from "../models/Booking.js";
import HttpError from "../utils/HttpError.js";
import { isObjectId } from "../utils/validators.js";
import { updateProviderRating } from "../utils/updateRating.js";
import { getPagination, pageMeta } from "../utils/pagination.js";

export const createReview = async (req, res) => {
  const { booking: bookingId, rating, comment } = req.body ?? {};
  if (!bookingId || rating === undefined) throw new HttpError(400, "Booking and rating are required");

  const value = Number(rating);
  if (!Number.isInteger(value) || value < 1 || value > 5) throw new HttpError(400, "Rating must be a whole number from 1 to 5");

  const booking = isObjectId(bookingId) ? await Booking.findById(bookingId) : null;
  if (!booking || String(booking.customer) !== String(req.user._id)) throw new HttpError(404, "Booking not found");
  if (booking.status !== "completed") throw new HttpError(400, "You can review only completed bookings");
  if (await Review.exists({ booking: booking._id })) throw new HttpError(409, "You have already reviewed this booking");

  const review = await Review.create({
    booking: booking._id, customer: req.user._id, provider: booking.provider, rating: value, comment,
  });
  await updateProviderRating(booking.provider);
  res.status(201).json({ success: true, data: review });
};

export const getProviderReviews = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 10);
  const filter = { provider: req.params.providerId };
  const [reviews, total] = await Promise.all([
    Review.find(filter).populate("customer", "name").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Review.countDocuments(filter),
  ]);
  res.json({ success: true, data: reviews, pagination: pageMeta(total, page, limit) });
};
