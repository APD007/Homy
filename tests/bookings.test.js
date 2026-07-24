import request from "supertest";
import { startDB, clearDB } from "./helpers/db.js";

let app, Listing, User, Booking;

beforeAll(async () => {
  await startDB();
  app = (await import("../app.js")).default;
  Listing = (await import("../models/listing.js")).Listing;
  User = (await import("../models/user.js")).User;
  Booking = (await import("../models/booking.js")).Booking;
});

beforeEach(async () => {
  await clearDB();
});

async function makeUser(username) {
  return User.register(
    new User({ username, email: `${username}@example.com` }),
    "password123"
  );
}

async function loginAgent(username) {
  const agent = request.agent(app);
  await agent
    .post("/signup")
    .type("form")
    .send({ username, email: `${username}@example.com`, password: "password123" });
  const user = await User.findOne({ username });
  return { agent, user };
}

async function makeListing(ownerId, price = 1000) {
  return Listing.create({
    title: "Bookable Place",
    description: "Nice",
    image: { url: "http://example.com/i.jpg", filename: "i" },
    price,
    location: "Goa",
    country: "India",
    owner: ownerId,
  });
}

// Returns YYYY-MM-DD for `days` from today.
function dateStr(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

describe("Booking creation", () => {
  it("requires authentication", async () => {
    const owner = await makeUser("owner");
    const listing = await makeListing(owner._id);
    const res = await request(app)
      .post(`/listings/${listing._id}/bookings`)
      .type("form")
      .send({ "booking[checkIn]": dateStr(1), "booking[checkOut]": dateStr(4), "booking[guests]": 2 });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/login");
  });

  it("creates a booking with correct nights and total price", async () => {
    const owner = await makeUser("owner");
    const listing = await makeListing(owner._id, 1000);
    const { agent } = await loginAgent("guest");

    const res = await agent
      .post(`/listings/${listing._id}/bookings`)
      .type("form")
      .send({ "booking[checkIn]": dateStr(1), "booking[checkOut]": dateStr(4), "booking[guests]": 2 });

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/bookings");

    const bookings = await Booking.find({ listing: listing._id });
    expect(bookings).toHaveLength(1);
    expect(bookings[0].nights).toBe(3);
    expect(bookings[0].totalPrice).toBe(3000);
    expect(bookings[0].status).toBe("confirmed");
  });

  it("rejects overlapping dates (no double-booking)", async () => {
    const owner = await makeUser("owner");
    const listing = await makeListing(owner._id);
    const { agent: a1 } = await loginAgent("guest1");
    const { agent: a2 } = await loginAgent("guest2");

    await a1
      .post(`/listings/${listing._id}/bookings`)
      .type("form")
      .send({ "booking[checkIn]": dateStr(1), "booking[checkOut]": dateStr(5) });

    // Overlaps the first range
    await a2
      .post(`/listings/${listing._id}/bookings`)
      .type("form")
      .send({ "booking[checkIn]": dateStr(3), "booking[checkOut]": dateStr(7) });

    const confirmed = await Booking.find({ listing: listing._id, status: "confirmed" });
    expect(confirmed).toHaveLength(1);
  });

  it("allows a non-overlapping booking after an existing one", async () => {
    const owner = await makeUser("owner");
    const listing = await makeListing(owner._id);
    const { agent: a1 } = await loginAgent("guest1");
    const { agent: a2 } = await loginAgent("guest2");

    await a1
      .post(`/listings/${listing._id}/bookings`)
      .type("form")
      .send({ "booking[checkIn]": dateStr(1), "booking[checkOut]": dateStr(3) });

    await a2
      .post(`/listings/${listing._id}/bookings`)
      .type("form")
      .send({ "booking[checkIn]": dateStr(3), "booking[checkOut]": dateStr(6) });

    const confirmed = await Booking.find({ listing: listing._id, status: "confirmed" });
    expect(confirmed).toHaveLength(2);
  });

  it("prevents owners from booking their own listing", async () => {
    const { agent, user } = await loginAgent("owner");
    const listing = await makeListing(user._id);
    await agent
      .post(`/listings/${listing._id}/bookings`)
      .type("form")
      .send({ "booking[checkIn]": dateStr(1), "booking[checkOut]": dateStr(3) });

    const bookings = await Booking.find({ listing: listing._id });
    expect(bookings).toHaveLength(0);
  });

  it("rejects a check-in date in the past", async () => {
    const owner = await makeUser("owner");
    const listing = await makeListing(owner._id);
    const { agent } = await loginAgent("guest");
    await agent
      .post(`/listings/${listing._id}/bookings`)
      .type("form")
      .send({ "booking[checkIn]": dateStr(-3), "booking[checkOut]": dateStr(2) });

    const bookings = await Booking.find({ listing: listing._id });
    expect(bookings).toHaveLength(0);
  });
});

describe("Booking cancellation", () => {
  it("lets the booker cancel (soft delete frees the dates)", async () => {
    const owner = await makeUser("owner");
    const listing = await makeListing(owner._id);
    const { agent, user } = await loginAgent("guest");
    await agent
      .post(`/listings/${listing._id}/bookings`)
      .type("form")
      .send({ "booking[checkIn]": dateStr(1), "booking[checkOut]": dateStr(4) });

    const booking = await Booking.findOne({ user: user._id });
    const res = await agent.delete(`/bookings/${booking._id}`);
    expect(res.status).toBe(302);

    const updated = await Booking.findById(booking._id);
    expect(updated.status).toBe("cancelled");
  });

  it("prevents a different user from cancelling someone's booking", async () => {
    const owner = await makeUser("owner");
    const listing = await makeListing(owner._id);
    const { agent, user } = await loginAgent("guest");
    await agent
      .post(`/listings/${listing._id}/bookings`)
      .type("form")
      .send({ "booking[checkIn]": dateStr(1), "booking[checkOut]": dateStr(4) });
    const booking = await Booking.findOne({ user: user._id });

    const { agent: intruder } = await loginAgent("intruder");
    await intruder.delete(`/bookings/${booking._id}`);

    const stillConfirmed = await Booking.findById(booking._id);
    expect(stillConfirmed.status).toBe("confirmed");
  });
});
