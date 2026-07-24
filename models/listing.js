import mongoose from "mongoose";
import { Review } from "./review.js";

const listingSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
  },
  description: String,
  image: {
    filename: String,
    url: { type: String },
  },

  price: Number,
  location: String,
  country: String,
  // GeoJSON point for map display (coordinates are [longitude, latitude]).
  // No defaults here on purpose: an unset geometry must stay ABSENT, otherwise
  // Mongoose would stamp `{ type: "Point" }` with no coordinates and the
  // 2dsphere index would reject the document.
  geometry: {
    type: {
      type: String,
      enum: ["Point"],
    },
    coordinates: {
      type: [Number],
    },
  },
  reviews: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Review",
    },
  ],
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
});

// Indexes to keep search / filter / sort queries fast as the collection grows.
listingSchema.index({ country: 1 });
listingSchema.index({ price: 1 });
listingSchema.index({ location: 1 });
// Text index for full-text search across title, location and description.
listingSchema.index({ title: "text", location: "text", description: "text" });
// Geospatial index for map / proximity queries (sparse: skip listings with
// no geometry so they don't violate the index).
listingSchema.index({ geometry: "2dsphere" }, { sparse: true });

listingSchema.post("findOneAndDelete", async function (doc) {
  if (doc) {
    await Review.deleteMany({
      _id: { $in: doc.reviews },
    });
  }
});

export const Listing =
  mongoose.models.Listing || mongoose.model("Listing", listingSchema);
