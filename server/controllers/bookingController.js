import Booking from "../models/Booking.js";
import Service from "../models/Service.js";
import ProviderProfile from "../models/ProviderProfile.js";
import Review from "../models/Review.js";
import HttpError from "../utils/HttpError.js";
import { isObjectId } from "../utils/validators.js";
import { parseBookingDate } from "../utils/dates.js";
import { getPagination, pageMeta } from "../utils/pagination.js";
import { TIME_SLOTS, STATUS_FLOW, ACTIVE_BOOKING_STATUSES } from "../utils/constants.js";

const POPULATE = [
  { path: "service", select: "title price category" },
  { path: "provider", select: "businessName district locality user" },
  { path: "customer", select: "name phone" },
];

// Privacy: a provider sees the customer's address and phone only once the booking is accepted.
const maskForProvider = (booking) => {
  const b = booking.toObject();
  if (!["accepted", "in_progress", "completed"].includes(b.status)) {
    b.address = "Hidden until you accept the booking";
    if (b.customer) b.customer = { _id: b.customer._id, name: b.customer.name };
  }
  return b;
};

export const createBooking = async (req, res) => {
  const { service: serviceId, scheduledDate, timeSlot, address, problemDescription } = req.body ?? {};

  if (!serviceId || !scheduledDate || !timeSlot || !address || !problemDescription) {
    throw new HttpError(400, "Service, date, time slot, address and problem description are required");
  }
  if (!TIME_SLOTS.includes(timeSlot)) throw new HttpError(400, `Time slot must be one of: ${TIME_SLOTS.join(", ")}`);
  if (String(address).trim().length < 10) throw new HttpError(400, "Please enter a complete address");
  const date = parseBookingDate(scheduledDate);

  // Mongoose does not verify references, so check each one ourselves.
  const service = isObjectId(serviceId) ? await Service.findById(serviceId) : null;
  if (!service || !service.isActive) throw new HttpError(404, "Service not found or unavailable");
  const provider = await ProviderProfile.findById(service.provider);
  if (!provider || provider.verificationStatus !== "approved") {
    throw new HttpError(400, "This provider is not available for booking");
  }

  const clash = await Booking.exists({
    provider: provider._id,
    scheduledDate: date,
    timeSlot,
    status: { $in: ACTIVE_BOOKING_STATUSES },
  });
  if (clash) throw new HttpError(409, "This provider is already booked for that date and time slot");

  let booking;
  try {
    booking = await Booking.create({
      customer: req.user._id,
      provider: provider._id,
      service: service._id,
      scheduledDate: date,
      timeSlot,
      address,
      problemDescription,
      priceAtBooking: service.price, // snapshot: later price changes do not affect this booking
    });
  } catch (err) {
    // Two requests passed the check above at the same time; the unique index let only one in.
    if (err.code === 11000) throw new HttpError(409, "This provider is already booked for that date and time slot");
    throw err;
  }
  res.status(201).json({ success: true, data: booking });
};

export const getMyBookings = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 10);
  const filter = { customer: req.user._id };
  if (req.query.status) filter.status = req.query.status;

  const [bookings, total] = await Promise.all([
    Booking.find(filter).populate(POPULATE).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Booking.countDocuments(filter),
  ]);
  const reviewed = new Set(
    (await Review.find({ booking: { $in: bookings.map((b) => b._id) } }).select("booking")).map((r) => String(r.booking)),
  );
  const data = bookings.map((b) => ({ ...b.toObject(), hasReview: reviewed.has(String(b._id)) }));
  res.json({ success: true, data, pagination: pageMeta(total, page, limit) });
};

export const getProviderBookings = async (req, res) => {
  const profile = await ProviderProfile.findOne({ user: req.user._id });
  if (!profile) return res.json({ success: true, data: [], pagination: pageMeta(0, 1, 10) });

  const { page, limit, skip } = getPagination(req.query, 10);
  const filter = { provider: profile._id };
  if (req.query.status) filter.status = req.query.status;

  const [bookings, total] = await Promise.all([
    Booking.find(filter).populate(POPULATE).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Booking.countDocuments(filter),
  ]);
  res.json({ success: true, data: bookings.map(maskForProvider), pagination: pageMeta(total, page, limit) });
};

export const getBooking = async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate(POPULATE);
  if (!booking) throw new HttpError(404, "Booking not found");

  const isCustomer = String(booking.customer._id) === String(req.user._id);
  const isProvider = booking.provider && String(booking.provider.user) === String(req.user._id);
  if (req.user.role !== "admin" && !isCustomer && !isProvider) throw new HttpError(404, "Booking not found");

  res.json({ success: true, data: isProvider ? maskForProvider(booking) : booking });
};

// Customer may cancel a pending booking; the provider moves it through the rest of the flow.
export const updateBookingStatus = async (req, res) => {
  const { status } = req.body ?? {};
  if (!status) throw new HttpError(400, "Status is required");

  const booking = await Booking.findById(req.params.id).populate("provider", "user");
  if (!booking) throw new HttpError(404, "Booking not found");

  let actor = null;
  if (req.user.role === "customer" && String(booking.customer) === String(req.user._id)) actor = "customer";
  if (req.user.role === "provider" && String(booking.provider.user) === String(req.user._id)) actor = "provider";
  if (!actor) throw new HttpError(404, "Booking not found");

  if (!STATUS_FLOW[booking.status][actor].includes(status)) {
    throw new HttpError(400, `Cannot change booking from "${booking.status}" to "${status}"`);
  }
  booking.status = status;
  await booking.save();
  res.json({ success: true, data: booking });
};
