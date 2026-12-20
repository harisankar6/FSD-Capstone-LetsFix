import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },
    scheduledDate: { type: Date, required: [true, "Date is required"] },
    timeSlot: { type: String, required: [true, "Time slot is required"] },
    address: {
      type: String,
      required: [true, "Address is required"],
      trim: true,
    },
    problemDescription: {
      type: String,
      required: [true, "Problem description is required"],
      trim: true,
    },
    priceAtBooking: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: [
        "pending",
        "accepted",
        "rejected",
        "in_progress",
        "completed",
        "cancelled",
      ],
      default: "pending",
    },
  },
  { timestamps: true },
);

// Database-level guarantee against double booking: only ONE live booking (pending, accepted
// or in_progress) may exist per provider + date + slot. The controller's check gives a friendly
// message; this index closes the race when two requests arrive at the same moment.
bookingSchema.index(
  { provider: 1, scheduledDate: 1, timeSlot: 1 },
  {
    unique: true,
    name: "one_live_booking_per_slot",
    partialFilterExpression: { status: { $in: ["pending", "accepted", "in_progress"] } },
  },
);

bookingSchema.index({ customer: 1 });
bookingSchema.index({ provider: 1 });
bookingSchema.index({ status: 1 });

export default mongoose.model("Booking", bookingSchema);
