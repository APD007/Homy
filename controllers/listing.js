import { Listing } from "../models/listing.js";
import geocode from "../utils/geocode.js";

export const index = async (req, res) => {
  // ---- Parse & sanitize query params ----
  const q = (req.query.q || "").toString().trim();
  const country = (req.query.country || "").toString().trim();
  const minPrice = Number(req.query.minPrice);
  const maxPrice = Number(req.query.maxPrice);
  const sort = (req.query.sort || "").toString();

  const PER_PAGE = 9;
  let page = parseInt(req.query.page, 10);
  if (!Number.isInteger(page) || page < 1) page = 1;

  // ---- Build the Mongo filter ----
  const filter = {};

  if (q) {
    // Escape user input before using it in a RegExp (prevents ReDoS / bad regex).
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(safe, "i");
    filter.$or = [{ title: rx }, { location: rx }, { country: rx }];
  }

  if (country) filter.country = country;

  if (!Number.isNaN(minPrice) || !Number.isNaN(maxPrice)) {
    filter.price = {};
    if (!Number.isNaN(minPrice)) filter.price.$gte = minPrice;
    if (!Number.isNaN(maxPrice)) filter.price.$lte = maxPrice;
    if (Object.keys(filter.price).length === 0) delete filter.price;
  }

  // ---- Sorting ----
  const sortMap = {
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    newest: { _id: -1 },
  };
  const sortBy = sortMap[sort] || { _id: -1 };

  // ---- Query + pagination (run count and page fetch in parallel) ----
  const [total, listings, countries] = await Promise.all([
    Listing.countDocuments(filter),
    Listing.find(filter)
      .sort(sortBy)
      .skip((page - 1) * PER_PAGE)
      .limit(PER_PAGE)
      .populate("owner"),
    Listing.distinct("country"), // for the country filter dropdown
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

  res.render("listings/index", {
    listings,
    countries: countries.filter(Boolean).sort(),
    total,
    page,
    totalPages,
    perPage: PER_PAGE,
    // echo current filters back to the view so the form stays populated
    filters: { q, country, minPrice: req.query.minPrice || "", maxPrice: req.query.maxPrice || "", sort },
  });
};

export const renderNewForm = (req, res) => {
  res.render("listings/new");
};

// Explore-map page: all listings that have coordinates, as GeoJSON for Leaflet.
export const mapView = async (req, res) => {
  const listings = await Listing.find({
    "geometry.coordinates": { $exists: true, $ne: [] },
  }).select("title price location country geometry image");

  const geojson = {
    type: "FeatureCollection",
    features: listings.map((l) => ({
      type: "Feature",
      geometry: l.geometry,
      properties: {
        id: l._id,
        title: l.title,
        price: l.price,
        location: l.location,
        country: l.country,
      },
    })),
  };

  res.render("listings/map", { geojson, count: listings.length });
};

export const showForm = async (req, res, next) => {
  const { id } = req.params;
  const listing = await Listing.findById(id)
    .populate({
      path: "reviews",
      populate: { path: "author" },
    })
    .populate("owner");

  if (!listing) {
    req.flash("error", "Listing you requested for does not exist");
    return res.redirect("/listings");
  }
  res.render("listings/show", { listing });
};

export const createForm = async (req, res) => {
  if (!req.file) {
    req.flash("error", "An image is required to create a listing.");
    return res.redirect("/listings/new");
  }
  const listing = new Listing(req.body.listing);
  listing.owner = req.user._id;
  listing.image = {
    url: req.file.path,
    filename: req.file.filename,
  };

  // Best-effort geocoding for the map (never blocks creation on failure).
  const coords = await geocode(`${listing.location}, ${listing.country}`);
  if (coords) listing.geometry = { type: "Point", coordinates: coords };

  await listing.save();
  req.flash("success", "New Listing created successfully!");
  res.redirect("/listings");
};

export const editForm = async (req, res, next) => {
  const { id } = req.params;
  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Listing you requested for does not exist");
    return res.redirect("/listings");
  }
  let originalImageUrl = listing.image.url;
  originalImageUrl = originalImageUrl.replace("/upload","/upload/w_250");
  res.render("listings/edit", { listing,originalImageUrl });
};

export const updateForm = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id);
  const locationChanged =
    listing.location !== req.body.listing.location ||
    listing.country !== req.body.listing.country;

  listing.title = req.body.listing.title;
  listing.description = req.body.listing.description;
  listing.price = req.body.listing.price;
  listing.location = req.body.listing.location;
  listing.country = req.body.listing.country;
  if (req.file) {
    listing.image.url = req.file.path;
    listing.image.filename = req.file.filename;
  }

  // Re-geocode only if the location/country actually changed.
  if (locationChanged) {
    const coords = await geocode(`${listing.location}, ${listing.country}`);
    if (coords) listing.geometry = { type: "Point", coordinates: coords };
  }

  await listing.save();
  req.flash("success", "Listing Updated Successfully!");
  res.redirect(`/listings/${listing._id}`);
};

export const deleteForm = async (req, res, next) => {
  await Listing.findByIdAndDelete(req.params.id);
  req.flash("success", "Listing Deleted Successfully!");
  res.redirect("/listings");
};
