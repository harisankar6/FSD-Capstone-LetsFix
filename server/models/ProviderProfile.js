import mongoose from "mongoose";

const providerProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    businessName: {
      type: String,
      required: [true, "Business name is required"],
      trim: true,
    },
    bio: { type: String, trim: true },
    experienceYears: { type: Number, min: 0 },
    district: {
      type: String,
      required: [true, "District is required"],
      trim: true,
    },
    locality: { type: String, trim: true },
    documents: [String],
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    rejectionReason: { type: String, trim: true },
    ratingAverage: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

providerProfileSchema.index({ district: 1, verificationStatus: 1 });

export default mongoose.model("ProviderProfile", providerProfileSchema);
