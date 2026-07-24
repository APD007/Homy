import { bookingSchema } from "../utils/validateBooking.js";
import ExpressError from "../utils/ExpressError.js";

const validateBooking = (req, res, next) => {
  const { error } = bookingSchema.validate(req.body);
  if (error) {
    const msg = error.details.map((el) => el.message).join(", ");
    throw new ExpressError(msg, 400);
  }
  next();
};

export default validateBooking;
