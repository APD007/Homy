import { Listing } from "../models/listing.js";
import { Booking } from "../models/booking.js";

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

  // Availability check: no overlapping confirmed booking may exist.
  // NOTE: under heavy concurrency this read-then-write has a race; in production
  // this would run inside a transaction on a replica set (or use app-level
  // locking). For this app the overlap query is sufficient and fully testable.
  const clashes = await Booking.findOverlapping(id, checkIn, checkOut);
  if (clashes.length > 0) {
    req.flash("error", "Those dates are not available. Please pick another range.");
    return res.redirect(`/listings/${id}`);
  }

  const booking = new Booking({
    listing: id,
    user: req.user._id,
    checkIn,
    checkOut,
    guests,
    nights,
    totalPrice: nights * (listing.price || 0),
  });
  await booking.save();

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

  // Soft cancel: keep the record but free the dates for others.
  booking.status = "cancelled";
  await booking.save();
  req.flash("success", "Booking cancelled.");
  res.redirect("/bookings");
};
