// Seed script: wipes listings and inserts sample data owned by a demo user.
import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import { Listing } from "../models/listing.js";
import { User } from "../models/user.js";
import { sampleListings } from "./data.js";
import geocode from "../utils/geocode.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dbUrl = process.env.ATLASDB_URL || "mongodb://127.0.0.1:27017/homy";

async function connectDB() {
  try {
    await mongoose.connect(dbUrl);
    console.log("✅ MongoDB connected");
  } catch (err) {
    console.error("❌ MongoDB connection failed:", err);
    process.exit(1);
  }
}

const initDB = async () => {
  try {
    // Ensure a demo owner exists (username: demo / password: demo1234).
    let owner = await User.findOne({ username: "demo" });
    if (!owner) {
      owner = await User.register(
        new User({ username: "demo", email: "demo@homy.local" }),
        "demo1234"
      );
      console.log("✅ Created demo user (username: demo, password: demo1234)");
    }

    await Listing.deleteMany({});

    // Geocode each listing so it appears on the map. Nominatim asks for
    // ~1 request/second, so we space the calls out.
    console.log("🌍 Geocoding sample listings (this takes ~30s)...");
    const listingsWithOwner = [];
    for (const listing of sampleListings) {
      const coords = await geocode(`${listing.location}, ${listing.country}`);
      listingsWithOwner.push({
        ...listing,
        owner: owner._id,
        ...(coords ? { geometry: { type: "Point", coordinates: coords } } : {}),
      });
      await sleep(1100);
    }

    await Listing.insertMany(listingsWithOwner);
    const geocoded = listingsWithOwner.filter((l) => l.geometry).length;
    console.log(`✅ Seeded ${listingsWithOwner.length} listings (${geocoded} geocoded)`);
    process.exit(0);
  } catch (err) {
    console.error("❌ Failed to initialize data:", err);
    process.exit(1);
  }
};

connectDB().then(initDB);
