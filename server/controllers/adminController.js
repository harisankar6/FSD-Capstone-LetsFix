import User from "../models/User.js";
import ProviderProfile from "../models/ProviderProfile.js";
import Service from "../models/Service.js";
import Booking from "../models/Booking.js";
import Review from "../models/Review.js";
import Category from "../models/Category.js";
import HttpError from "../utils/HttpError.js";
import { escapeRegex } from "../utils/validators.js";
import { getPagination, pageMeta } from "../utils/pagination.js";

const countBy = async (Model, field) => {
  const rows = await Model.aggregate([{ $group: { _id: `$${field}`, n: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((r) => [r._id, r.n]));
};

export const getStats = async (req, res) => {
  const [users, providers, bookings, services, reviews, categories, revenue, perDay, top] = await Promise.all([
    countBy(User, "role"),
    countBy(ProviderProfile, "verificationStatus"),
    countBy(Booking, "status"),
    Service.countDocuments(),
    Review.countDocuments(),
    Category.countDocuments(),
    Booking.aggregate([
      { $match: { status: "completed" } },
      { $group: { _id: null, total: { $sum: "$priceAtBooking" } } },
    ]),
    Booking.aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 7 * 24 * 3600 * 1000) } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, n: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    ProviderProfile.find({ verificationStatus: "approved", ratingCount: { $gt: 0 } })
      .sort({ ratingAverage: -1, ratingCount: -1 }).limit(5).select("businessName ratingAverage ratingCount"),
  ]);

  res.json({
    success: true,
    data: {
      users, providers, bookings, services, reviews, categories,
      completedRevenue: revenue[0]?.total ?? 0,
      bookingsLast7Days: perDay.map((d) => ({ date: d._id, count: d.n })),
      topProviders: top,
    },
  });
};

export const getUsers = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 10);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), "i");
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  res.json({ success: true, data: users, pagination: pageMeta(total, page, limit) });
};

export const setUserActive = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, "User not found");
  if (user.role === "admin") throw new HttpError(400, "Admin accounts cannot be disabled here");
  user.isActive = Boolean(req.body?.isActive);
  await user.save();
  res.json({ success: true, data: user });
};

export const getProviders = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 10);
  const filter = {};
  if (req.query.status) filter.verificationStatus = req.query.status;
  const [providers, total] = await Promise.all([
    ProviderProfile.find(filter).populate("user", "name email phone").sort({ createdAt: -1 }).skip(skip).limit(limit),
    ProviderProfile.countDocuments(filter),
  ]);
  res.json({ success: true, data: providers, pagination: pageMeta(total, page, limit) });
};

export const reviewProvider = async (req, res) => {
  const { status, reason } = req.body ?? {};
  if (!["approved", "rejected"].includes(status)) throw new HttpError(400, "Status must be approved or rejected");
  if (status === "rejected" && !String(reason ?? "").trim()) throw new HttpError(400, "A rejection reason is required");

  const profile = await ProviderProfile.findById(req.params.id);
  if (!profile) throw new HttpError(404, "Provider not found");
  profile.verificationStatus = status;
  profile.rejectionReason = status === "rejected" ? reason.trim() : undefined;
  await profile.save();
  res.json({ success: true, data: profile });
};

export const getAllServices = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 10);
  const [services, total] = await Promise.all([
    Service.find().populate("category", "name").populate("provider", "businessName district").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Service.countDocuments(),
  ]);
  res.json({ success: true, data: services, pagination: pageMeta(total, page, limit) });
};

export const setServiceActive = async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) throw new HttpError(404, "Service not found");
  service.isActive = Boolean(req.body?.isActive);
  await service.save();
  res.json({ success: true, data: service });
};

export const getAllBookings = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 10);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate("customer", "name email").populate("provider", "businessName").populate("service", "title")
      .sort({ createdAt: -1 }).skip(skip).limit(limit),
    Booking.countDocuments(filter),
  ]);
  res.json({ success: true, data: bookings, pagination: pageMeta(total, page, limit) });
};
