import mongoose from "mongoose";
import Review from "../models/Review.js";
import ProviderProfile from "../models/ProviderProfile.js";

// Recalculate a provider's average rating and review count from all reviews.
export const updateProviderRating = async (providerId) => {
  const [stats] = await Review.aggregate([
    { $match: { provider: new mongoose.Types.ObjectId(providerId) } },
    { $group: { _id: "$provider", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  await ProviderProfile.findByIdAndUpdate(providerId, {
    ratingAverage: stats ? Math.round(stats.avg * 10) / 10 : 0,
    ratingCount: stats ? stats.count : 0,
  });
};
