import request from "supertest";
import { startDB, clearDB } from "./helpers/db.js";

let app, Listing, User;

beforeAll(async () => {
  await startDB();
  app = (await import("../app.js")).default;
  Listing = (await import("../models/listing.js")).Listing;
  User = (await import("../models/user.js")).User;
});

beforeEach(async () => {
  await clearDB();
});

// Helper: create a user directly and return the doc.
async function makeUser(username) {
  return User.register(
    new User({ username, email: `${username}@example.com` }),
    "password123"
  );
}

// Helper: sign up through the app so the returned agent holds a session.
async function loginAgent(username) {
  const agent = request.agent(app);
  await agent
    .post("/signup")
    .type("form")
    .send({ username, email: `${username}@example.com`, password: "password123" });
  const user = await User.findOne({ username });
  return { agent, user };
}

// Helper: seed listings for a given owner.
async function seedListings(ownerId, items) {
  return Listing.insertMany(
    items.map((it) => ({
      title: it.title,
      description: it.description || "A nice place",
      image: { url: "http://example.com/img.jpg", filename: "img" },
      price: it.price,
      location: it.location,
      country: it.country,
      owner: ownerId,
    }))
  );
}

describe("GET /listings — search, filter, pagination", () => {
  let owner;
  beforeEach(async () => {
    owner = await makeUser("owner");
    await seedListings(owner._id, [
      { title: "Beach House", price: 1000, location: "Goa", country: "India" },
      { title: "City Loft", price: 2000, location: "Mumbai", country: "India" },
      { title: "Mountain Cabin", price: 3000, location: "Aspen", country: "United States" },
      { title: "Desert Villa", price: 5000, location: "Dubai", country: "UAE" },
    ]);
  });

  it("returns all listings by default", async () => {
    const res = await request(app).get("/listings");
    expect(res.status).toBe(200);
    expect(res.text).toContain("4</strong> listing");
  });

  it("filters by search term", async () => {
    const res = await request(app).get("/listings?q=Beach");
    expect(res.status).toBe(200);
    expect(res.text).toContain("Beach House");
    expect(res.text).not.toContain("Desert Villa");
  });

  it("filters by country", async () => {
    const res = await request(app).get("/listings?country=India");
    expect(res.text).toContain("Beach House");
    expect(res.text).toContain("City Loft");
    expect(res.text).not.toContain("Mountain Cabin");
  });

  it("filters by price range", async () => {
    const res = await request(app).get("/listings?minPrice=1500&maxPrice=3500");
    expect(res.text).toContain("City Loft");
    expect(res.text).toContain("Mountain Cabin");
    expect(res.text).not.toContain("Beach House");
    expect(res.text).not.toContain("Desert Villa");
  });

  it("shows an empty state when nothing matches", async () => {
    const res = await request(app).get("/listings?q=nonexistentxyz");
    expect(res.text).toContain("No listings match your search");
  });

  it("paginates results", async () => {
    // add enough to force a second page (9 per page)
    await seedListings(
      owner._id,
      Array.from({ length: 8 }, (_, i) => ({
        title: `Extra ${i}`,
        price: 100,
        location: "Somewhere",
        country: "India",
      }))
    );
    const res = await request(app).get("/listings?page=2");
    expect(res.status).toBe(200);
    expect(res.text).toContain("Page 2 of");
  });
});

describe("GET /listings/map", () => {
  it("renders the map page (not captured by /:id) with geocoded listings", async () => {
    const owner = await makeUser("owner");
    await Listing.create({
      title: "Geo Place",
      description: "x",
      image: { url: "http://example.com/i.jpg", filename: "i" },
      price: 1000,
      location: "Goa",
      country: "India",
      owner: owner._id,
      geometry: { type: "Point", coordinates: [73.87, 15.29] },
    });
    const res = await request(app).get("/listings/map");
    expect(res.status).toBe(200);
    expect(res.text).toContain("Explore on the map");
    expect(res.text).toContain("Feature");
  });
});

describe("Authorization", () => {
  it("blocks unauthenticated users from the new-listing form", async () => {
    const res = await request(app).get("/listings/new");
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/login");
  });

  it("blocks a non-owner from the edit form", async () => {
    const owner = await makeUser("owner");
    const [listing] = await seedListings(owner._id, [
      { title: "Owned", price: 1000, location: "Goa", country: "India" },
    ]);
    const { agent } = await loginAgent("intruder");
    const res = await agent.get(`/listings/${listing._id}/edit`);
    // isOwner redirects away (not the 200 edit page)
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(`/listings/${listing._id}`);
  });

  it("lets the owner reach the edit form", async () => {
    const { agent, user } = await loginAgent("owner");
    const [listing] = await seedListings(user._id, [
      { title: "Owned", price: 1000, location: "Goa", country: "India" },
    ]);
    const res = await agent.get(`/listings/${listing._id}/edit`);
    expect(res.status).toBe(200);
    expect(res.text).toContain("Edit Listing");
  });

  it("prevents a non-owner from deleting a listing", async () => {
    const owner = await makeUser("owner");
    const [listing] = await seedListings(owner._id, [
      { title: "Owned", price: 1000, location: "Goa", country: "India" },
    ]);
    const { agent } = await loginAgent("intruder");
    await agent.delete(`/listings/${listing._id}`);
    const stillThere = await Listing.findById(listing._id);
    expect(stillThere).not.toBeNull();
  });
});
