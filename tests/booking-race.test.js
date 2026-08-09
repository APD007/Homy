/**
 * Demonstrates the TOCTOU race in createBooking.
 *
 * controllers/booking.js checks availability with Booking.findOverlapping()
 * and then saves. Between the read and the write there is no lock, no
 * transaction, and no unique constraint, so N concurrent requests for the
 * same dates all observe an empty overlap set and all commit.
 *
 * The compound index {listing, status, checkIn, checkOut} makes that lookup
 * fast; it does not make it exclusive.
 */
import request from "supertest";
import { startDB, clearDB } from "./helpers/db.js";

let app, Listing, User, Booking, BookingNight;

beforeAll(async () => {
  await startDB();
  app = (await import("../app.js")).default;
  Listing = (await import("../models/listing.js")).Listing;
  User = (await import("../models/user.js")).User;
  Booking = (await import("../models/booking.js")).Booking;
  BookingNight = (await import("../models/booking.js")).BookingNight;
  // Indexes are built asynchronously. Without this the first inserts can land
  // before the unique index exists, and the constraint silently does nothing.
  await BookingNight.init();
}, 300000); // first run downloads the in-memory mongod binary

beforeEach(async () => {
  await clearDB();
});

async function signup(username) {
  const agent = request.agent(app);
  await agent
    .post("/signup")
    .type("form")
    .send({ username, email: `${username}@example.com`, password: "password123" });
  return agent;
}

test("concurrent bookings for identical dates yield exactly one booking", async () => {
  const owner = await User.register(
    new User({ username: "owner", email: "owner@example.com" }),
    "password123"
  );
  const listing = await Listing.create({
    title: "Bookable Place",
    description: "Nice",
    image: { url: "http://example.com/i.jpg", filename: "i" },
    price: 1000,
    location: "Goa",
    country: "India",
    owner: owner._id,
  });

  const N = 8;
  const agents = await Promise.all(
    Array.from({ length: N }, (_, i) => signup(`guest${i}`))
  );

  const checkIn = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const checkOut = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);

  // Fire all N in the same tick — this is what makes the window observable.
  await Promise.all(
    agents.map((a) =>
      a
        .post(`/listings/${listing._id}/bookings`)
        .type("form")
        .send({
          "booking[checkIn]": checkIn,
          "booking[checkOut]": checkOut,
          "booking[guests]": 1,
        })
    )
  );

  const confirmed = await Booking.find({ listing: listing._id, status: "confirmed" });
  console.log(
    `\n  RACE RESULT: ${confirmed.length} confirmed bookings created for the ` +
      `same ${checkIn} → ${checkOut} window (expected 1).\n`
  );

  expect(confirmed.length).toBe(1);
  // The winning booking must own exactly one night document per night booked.
  const nights = await BookingNight.find({ listing: listing._id });
  expect(nights).toHaveLength(3);
  expect(String(nights[0].booking)).toBe(String(confirmed[0]._id));
}, 60000);
