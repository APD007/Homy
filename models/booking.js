import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Listing",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    checkIn: { type: Date, required: true },
    checkOut: { type: Date, required: true },
    guests: { type: Number, default: 1, min: 1 },
    nights: { type: Number, required: true, min: 1 },
    totalPrice: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["confirmed", "cancelled"],
      default: "confirmed",
    },
  },
  { timestamps: true }
);

// Common query patterns: a user's bookings, and availability lookups per listing.
bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ listing: 1, status: 1, checkIn: 1, checkOut: 1 });

/**
 * Find bookings on a listing whose date range overlaps [checkIn, checkOut).
 * Two ranges overlap iff existing.checkIn < newCheckOut AND existing.checkOut > newCheckIn.
 * Optionally exclude a booking id (useful when editing).
 */
bookingSchema.statics.findOverlapping = function (
  listingId,
  checkIn,
  checkOut,
  excludeId = null
) {
  const query = {
    listing: listingId,
    status: "confirmed",
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn },
  };
  if (excludeId) query._id = { $ne: excludeId };
  return this.find(query);
};

export const Booking =
  mongoose.models.Booking || mongoose.model("Booking", bookingSchema);
