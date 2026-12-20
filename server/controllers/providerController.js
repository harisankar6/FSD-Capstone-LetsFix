import fs from "fs/promises";
import path from "path";
import mongoose from "mongoose";
import ProviderProfile from "../models/ProviderProfile.js";
import Service from "../models/Service.js";
import Review from "../models/Review.js";
import Category from "../models/Category.js";
import HttpError from "../utils/HttpError.js";
import { DOCUMENT_DIR } from "../middleware/uploadMiddleware.js";
import { escapeRegex, isObjectId } from "../utils/validators.js";
import { getPagination, pageMeta } from "../utils/pagination.js";

const getOwnProfile = async (userId) => {
  const profile = await ProviderProfile.findOne({ user: userId });
  if (!profile) throw new HttpError(404, "Create your provider profile first");
  return profile;
};

export const getMyProfile = async (req, res) => {
  const profile = await ProviderProfile.findOne({ user: req.user._id });
  res.json({ success: true, data: profile }); // null when not created yet
};

// Create or update the logged-in provider's own profile.
export const saveMyProfile = async (req, res) => {
  const { businessName, bio, experienceYears, district, locality } = req.body ?? {};
  let profile = await ProviderProfile.findOne({ user: req.user._id });

  if (!profile) {
    profile = new ProviderProfile({ user: req.user._id });
  } else if (profile.verificationStatus === "rejected") {
    // Editing after a rejection re-submits the profile for review.
    profile.verificationStatus = "pending";
    profile.rejectionReason = undefined;
  }

  if (businessName !== undefined) profile.businessName = businessName;
  if (bio !== undefined) profile.bio = bio;
  if (district !== undefined) profile.district = district;
  if (locality !== undefined) profile.locality = locality;
  if (experienceYears !== undefined && experienceYears !== "") {
    if (Number.isNaN(Number(experienceYears)) || Number(experienceYears) < 0) {
      throw new HttpError(400, "Experience must be a non-negative number");
    }
    profile.experienceYears = Number(experienceYears);
  }

  const isNew = profile.isNew;
  await profile.save();
  res.status(isNew ? 201 : 200).json({ success: true, data: profile });
};

export const uploadVerificationDocs = async (req, res) => {
  const profile = await getOwnProfile(req.user._id);
  const files = req.files ?? [];
  if (!files.length) throw new HttpError(400, "Please attach at least one file");

  if (profile.documents.length + files.length > 5) {
    await Promise.all(files.map((f) => fs.unlink(f.path).catch(() => {})));
    throw new HttpError(400, "You can keep at most 5 documents");
  }
  profile.documents.push(...files.map((f) => f.filename));
  if (profile.verificationStatus === "rejected") {
    profile.verificationStatus = "pending";
    profile.rejectionReason = undefined;
  }
  await profile.save();
  res.status(201).json({ success: true, data: profile });
};

export const deleteVerificationDoc = async (req, res) => {
  const profile = await getOwnProfile(req.user._id);
  const { filename } = req.params;
  if (!profile.documents.includes(filename)) throw new HttpError(404, "Document not found");
  profile.documents = profile.documents.filter((d) => d !== filename);
  await profile.save();
  await fs.unlink(path.join(DOCUMENT_DIR, path.basename(filename))).catch(() => {});
  res.json({ success: true, data: profile });
};

// Documents are private: only the owning provider or an admin may download.
export const getDocument = async (req, res) => {
  const filename = path.basename(req.params.filename);
  const profile = await ProviderProfile.findOne({ documents: filename });
  if (!profile) throw new HttpError(404, "Document not found");
  const isOwner = String(profile.user) === String(req.user._id);
  if (!isOwner && req.user.role !== "admin") throw new HttpError(403, "You do not have permission to do this");
  res.sendFile(path.join(DOCUMENT_DIR, filename));
};

// Public: browse approved providers with filters, search, sort and pagination.
export const listProviders = async (req, res) => {
  const { q, district, locality, category, minPrice, maxPrice, sort } = req.query;
  const { page, limit, skip } = getPagination(req.query, 9);

  const match = { verificationStatus: "approved" };
  if (district) match.district = new RegExp(`^${escapeRegex(district)}$`, "i");
  if (locality) match.locality = new RegExp(escapeRegex(locality), "i");
  if (q) match.businessName = new RegExp(escapeRegex(q), "i");

  // Category / price filters apply to the provider's active services.
  if (category || minPrice || maxPrice) {
    const svc = { isActive: true };
    if (category) {
      const cat = isObjectId(category)
        ? await Category.findById(category)
        : await Category.findOne({ slug: String(category).toLowerCase() });
      svc.category = cat ? cat._id : new mongoose.Types.ObjectId();
    }
    if (minPrice || maxPrice) {
      svc.price = {};
      if (minPrice) svc.price.$gte = Number(minPrice);
      if (maxPrice) svc.price.$lte = Number(maxPrice);
    }
    match._id = { $in: await Service.distinct("provider", svc) };
  }

  const sortMap = {
    rating: { ratingAverage: -1, ratingCount: -1 },
    experience: { experienceYears: -1 },
    price_asc: { minPrice: 1 },
    price_desc: { minPrice: -1 },
    newest: { createdAt: -1 },
  };

  const [result] = await ProviderProfile.aggregate([
    { $match: match },
    { $lookup: { from: "services", localField: "_id", foreignField: "provider", as: "services",
        pipeline: [{ $match: { isActive: true } }] } },
    { $lookup: { from: "users", localField: "user", foreignField: "_id", as: "owner" } },
    { $unwind: "$owner" },
    { $lookup: { from: "categories", localField: "services.category", foreignField: "_id", as: "cats" } },
    { $addFields: {
        minPrice: { $min: "$services.price" },
        serviceCount: { $size: "$services" },
        name: "$owner.name",
        categories: { $map: { input: "$cats", as: "c", in: { _id: "$$c._id", name: "$$c.name", slug: "$$c.slug" } } },
    } },
    { $project: { services: 0, owner: 0, cats: 0, documents: 0, user: 0, rejectionReason: 0 } },
    { $sort: sortMap[sort] || sortMap.rating },
    { $facet: { items: [{ $skip: skip }, { $limit: limit }], total: [{ $count: "n" }] } },
  ]);

  const total = result.total[0]?.n ?? 0;
  res.json({ success: true, data: result.items, pagination: pageMeta(total, page, limit) });
};

// Public: one approved provider with its active services and recent reviews.
export const getProvider = async (req, res) => {
  const profile = await ProviderProfile.findById(req.params.id)
    .populate("user", "name")
    .select("-documents -rejectionReason");
  if (!profile || profile.verificationStatus !== "approved") throw new HttpError(404, "Provider not found");

  const [services, reviews] = await Promise.all([
    Service.find({ provider: profile._id, isActive: true }).populate("category", "name slug").sort({ price: 1 }),
    Review.find({ provider: profile._id }).populate("customer", "name").sort({ createdAt: -1 }).limit(20),
  ]);
  res.json({ success: true, data: { profile, services, reviews } });
};
