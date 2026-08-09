import { Listing } from "../models/listing.js";
import { Booking, BookingNight } from "../models/booking.js";
import mongoose from "mongoose";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

// Number of nights between two dates (whole days, min 0).
function nightsBetween(checkIn, checkOut) {
  return Math.round((checkOut.getTime() - checkIn.getTime()) / MS_PER_DAY);
}

export const createBooking = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "That listing does not exist.");
    return res.redirect("/listings");
  }

  // Owners can't book their own place.
  if (listing.owner.equals(req.user._id)) {
    req.flash("error", "You cannot book your own listing.");
    return res.redirect(`/listings/${id}`);
  }

  const checkIn = new Date(req.body.booking.checkIn);
  const checkOut = new Date(req.body.booking.checkOut);
  const guests = Number(req.body.booking.guests) || 1;

  // Reject past check-in dates (compare against start of today).
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (checkIn < today) {
    req.flash("error", "Check-in date cannot be in the past.");
    return res.redirect(`/listings/${id}`);
  }

  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1) {
    req.flash("error", "Booking must be for at least one night.");
    return res.redirect(`/listings/${id}`);
  }

  // Fast path: reject obvious clashes with a cheap indexed read so the common
  // case never has to provoke a duplicate-key error.
  const clashes = await Booking.findOverlapping(id, checkIn, checkOut);
  if (clashes.length > 0) {
    req.flash("error", "Those dates are not available. Please pick another range.");
    return res.redirect(`/listings/${id}`);
  }

  // Correctness path. The read above is a read-then-write and races under
  // concurrency; a transaction would not save us either, because two snapshot-
  // isolated transactions can both observe no overlap and both commit (write
  // skew). Claiming the nights through a unique index makes the loser of the
  // race fail at the storage engine instead.
  //
  // The booking id is minted here so the night documents can reference it
  // before the booking itself is written.
  const bookingId = new mongoose.Types.ObjectId();
  const nightDocs = BookingNight.nightsFor(checkIn, checkOut).map((date) => ({
    booking: bookingId,
    listing: id,
    date,
  }));

  try {
    await BookingNight.insertMany(nightDocs, { ordered: true });
  } catch (err) {
    if (err && err.code === 11000) {
      // Someone else claimed at least one of these nights first. Release any
      // nights this request did manage to claim before bailing out.
      await BookingNight.deleteMany({ booking: bookingId });
      req.flash("error", "Those dates are not available. Please pick another range.");
      return res.redirect(`/listings/${id}`);
    }
    throw err;
  }

  const booking = new Booking({
    _id: bookingId,
    listing: id,
    user: req.user._id,
    checkIn,
    checkOut,
    guests,
    nights,
    totalPrice: nights * (listing.price || 0),
  });
  try {
    await booking.save();
  } catch (err) {
    // Never leave nights claimed by a booking that does not exist.
    await BookingNight.deleteMany({ booking: bookingId });
    throw err;
  }

  req.flash("success", `Booked ${listing.title} for ${nights} night(s)!`);
  res.redirect("/bookings");
};

export const myBookings = async (req, res) => {
  const bookings = await Booking.find({ user: req.user._id })
    .populate("listing")
    .sort({ createdAt: -1 });
  res.render("bookings/index", { bookings });
};

export const cancelBooking = async (req, res) => {
  const { bookingId } = req.params;
  const booking = await Booking.findById(bookingId);

  if (!booking) {
    req.flash("error", "Booking not found.");
    return res.redirect("/bookings");
  }
  if (!booking.user.equals(req.user._id)) {
    req.flash("error", "You do not have permission to cancel this booking.");
    return res.redirect("/bookings");
  }

  // Soft cancel: keep the record, but release the claimed nights so the dates
  // become bookable again.
  booking.status = "cancelled";
  await booking.save();
  await BookingNight.deleteMany({ booking: booking._id });
  req.flash("success", "Booking cancelled.");
  res.redirect("/bookings");
};
