import mongoose from "mongoose";
import Service from "../models/Service.js";
import ProviderProfile from "../models/ProviderProfile.js";
import Category from "../models/Category.js";
import Booking from "../models/Booking.js";
import HttpError from "../utils/HttpError.js";
import { escapeRegex, isObjectId } from "../utils/validators.js";
import { getPagination, pageMeta } from "../utils/pagination.js";

const ownProfile = async (userId) => {
  const profile = await ProviderProfile.findOne({ user: userId });
  if (!profile) throw new HttpError(400, "Create your provider profile first");
  return profile;
};

const checkPrice = (price) => {
  if (price === undefined || price === "" || Number.isNaN(Number(price)) || Number(price) < 0) {
    throw new HttpError(400, "Price must be a non-negative number");
  }
  return Math.round(Number(price)); // whole rupees
};

const ownService = async (id, profile) => {
  const service = await Service.findById(id);
  if (!service || String(service.provider) !== String(profile._id)) {
    throw new HttpError(404, "Service not found");
  }
  return service;
};

// Public search: only active services of approved providers.
export const searchServices = async (req, res) => {
  const { q, category, minPrice, maxPrice, district, locality, provider, sort } = req.query;
  const { page, limit, skip } = getPagination(req.query, 9);

  const profileMatch = { verificationStatus: "approved" };
  if (district) profileMatch.district = new RegExp(`^${escapeRegex(district)}$`, "i");
  if (locality) profileMatch.locality = new RegExp(escapeRegex(locality), "i");
  const providerIds = await ProviderProfile.distinct("_id", profileMatch);

  const match = { isActive: true, provider: { $in: providerIds } };
  if (provider && isObjectId(provider)) {
    match.provider = new mongoose.Types.ObjectId(provider);
    if (!providerIds.some((id) => String(id) === provider)) match.provider = { $in: [] };
  }
  if (category) {
    const cat = isObjectId(category)
      ? await Category.findById(category)
      : await Category.findOne({ slug: String(category).toLowerCase() });
    match.category = cat ? cat._id : new mongoose.Types.ObjectId();
  }
  if (minPrice || maxPrice) {
    match.price = {};
    if (minPrice) match.price.$gte = Number(minPrice);
    if (maxPrice) match.price.$lte = Number(maxPrice);
  }
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    match.$or = [{ title: rx }, { description: rx }];
  }

  const sortMap = {
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    newest: { createdAt: -1 },
    rating: { "provider.ratingAverage": -1, "provider.ratingCount": -1 },
  };

  const [result] = await Service.aggregate([
    { $match: match },
    { $lookup: { from: "providerprofiles", localField: "provider", foreignField: "_id", as: "provider" } },
    { $unwind: "$provider" },
    { $lookup: { from: "users", localField: "provider.user", foreignField: "_id", as: "owner" } },
    { $unwind: "$owner" },
    { $lookup: { from: "categories", localField: "category", foreignField: "_id", as: "category" } },
    { $unwind: "$category" },
    { $project: {
        title: 1, description: 1, price: 1, createdAt: 1,
        category: { _id: 1, name: 1, slug: 1 },
        provider: { _id: 1, businessName: 1, district: 1, locality: 1, ratingAverage: 1, ratingCount: 1,
                    name: "$owner.name" },
    } },
    { $sort: sortMap[sort] || sortMap.newest },
    { $facet: { items: [{ $skip: skip }, { $limit: limit }], total: [{ $count: "n" }] } },
  ]);

  const total = result.total[0]?.n ?? 0;
  res.json({ success: true, data: result.items, pagination: pageMeta(total, page, limit) });
};

export const getService = async (req, res) => {
  const service = await Service.findById(req.params.id)
    .populate("category", "name slug")
    .populate("provider", "businessName district locality ratingAverage ratingCount verificationStatus");
  if (!service || !service.isActive || service.provider.verificationStatus !== "approved") {
    throw new HttpError(404, "Service not found");
  }
  res.json({ success: true, data: service });
};

export const getMyServices = async (req, res) => {
  const profile = await ProviderProfile.findOne({ user: req.user._id });
  if (!profile) return res.json({ success: true, count: 0, data: [] });
  const services = await Service.find({ provider: profile._id }).populate("category", "name slug").sort({ createdAt: -1 });
  res.json({ success: true, count: services.length, data: services });
};

export const createService = async (req, res) => {
  const profile = await ownProfile(req.user._id);
  const { category, title, description, price } = req.body ?? {};
  if (!category || !title) throw new HttpError(400, "Category and title are required");

  const cat = isObjectId(category) ? await Category.findById(category) : null;
  if (!cat || !cat.isActive) throw new HttpError(400, "Category does not exist");

  const service = await Service.create({
    provider: profile._id, category: cat._id, title, description, price: checkPrice(price),
  });
  res.status(201).json({ success: true, data: service });
};

export const updateService = async (req, res) => {
  const profile = await ownProfile(req.user._id);
  const service = await ownService(req.params.id, profile);
  const { category, title, description, price, isActive } = req.body ?? {};

  if (category !== undefined) {
    const cat = isObjectId(category) ? await Category.findById(category) : null;
    if (!cat || !cat.isActive) throw new HttpError(400, "Category does not exist");
    service.category = cat._id;
  }
  if (title !== undefined) service.title = title;
  if (description !== undefined) service.description = description;
  if (price !== undefined) service.price = checkPrice(price);
  if (isActive !== undefined) service.isActive = Boolean(isActive);
  await service.save();
  res.json({ success: true, data: service });
};

// Delete when never booked, otherwise just deactivate so old bookings stay valid.
export const deleteService = async (req, res) => {
  const profile = await ownProfile(req.user._id);
  const service = await ownService(req.params.id, profile);

  if (await Booking.exists({ service: service._id })) {
    service.isActive = false;
    await service.save();
    return res.json({ success: true, deactivated: true, message: "Service has bookings, so it was deactivated", data: service });
  }
  await service.deleteOne();
  res.json({ success: true, deactivated: false, message: "Service deleted" });
};
