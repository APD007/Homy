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

/**
 * One document per booked night, carrying the constraint the application
 * cannot enforce on its own.
 *
 * The overlap query in the controller is a read-then-write: two concurrent
 * requests both observe an empty overlap set and both commit. Wrapping it in a
 * transaction does NOT help -- MongoDB transactions provide snapshot
 * isolation, and this is write skew, which snapshot isolation permits.
 *
 * A unique index does not care about isolation levels. Whichever writer loses
 * the race gets a duplicate-key error from the storage engine, so the
 * "no two confirmed bookings overlap" invariant is enforced by the database
 * rather than hoped for by the request handler.
 */
const bookingNightSchema = new mongoose.Schema({
  booking: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Booking",
    required: true,
    index: true,
  },
  listing: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Listing",
    required: true,
  },
  //Midnight UTC of a single booked night.
  date: { type: Date, required: true },
});

bookingNightSchema.index({ listing: 1, date: 1 }, { unique: true });

/** Midnight-UTC nights covering [checkIn, checkOut). */
bookingNightSchema.statics.nightsFor = function (checkIn, checkOut) {
  const nights = [];
  const cursor = new Date(
    Date.UTC(checkIn.getUTCFullYear(), checkIn.getUTCMonth(), checkIn.getUTCDate())
  );
  const end = new Date(
    Date.UTC(checkOut.getUTCFullYear(), checkOut.getUTCMonth(), checkOut.getUTCDate())
  );
  while (cursor < end) {
    nights.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return nights;
};

export const BookingNight =
  mongoose.models.BookingNight ||
  mongoose.model("BookingNight", bookingNightSchema);

export const Booking =
  mongoose.models.Booking || mongoose.model("Booking", bookingSchema);
