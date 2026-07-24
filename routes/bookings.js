import express from "express";
import wrapAsync from "../utils/wrapAsync.js";
import { isLoggedIn } from "../middleware/isLoggedIn.js";
import validateBooking from "../middleware/validateBooking.js";
import {
  createBooking,
  myBookings,
  cancelBooking,
} from "../controllers/booking.js";

const router = express.Router();

// Create a booking for a listing.
router.post(
  "/listings/:id/bookings",
  isLoggedIn,
  validateBooking,
  wrapAsync(createBooking)
);

// Current user's bookings.
router.get("/bookings", isLoggedIn, wrapAsync(myBookings));

// Cancel a booking.
router.delete("/bookings/:bookingId", isLoggedIn, wrapAsync(cancelBooking));

export default router;
