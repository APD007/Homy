import Joi from "joi";

export const bookingSchema = Joi.object({
  booking: Joi.object({
    checkIn: Joi.date().required(),
    checkOut: Joi.date().greater(Joi.ref("checkIn")).required().messages({
      "date.greater": "Check-out date must be after the check-in date.",
    }),
    guests: Joi.number().integer().min(1).max(50).default(1),
  }).required(),
});
