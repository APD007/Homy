import dotenv from "dotenv";
dotenv.config();
const dbUrl = process.env.ATLASDB_URL;
import express from "express";
import path from "path";
import ejsMate from "ejs-mate";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import methodOverride from "method-override";
import ExpressError from "./utils/ExpressError.js";
import listingRoutes from "./routes/listings.js";
import reviewRoutes from "./routes/reviews.js";
import userRoutes from "./routes/users.js";
import bookingRoutes from "./routes/bookings.js";
import session from "express-session";
import MongoStore from "connect-mongo";
import flash from "connect-flash";
import passport from "passport";
import LocalStrategy from "passport-local";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { User } from "./models/user.js";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import mongoSanitize from "./middleware/sanitize.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.engine("ejs", ejsMate);

// Trust the first proxy (needed for secure cookies / rate-limit IPs behind
// hosts like Render, Railway, Heroku).
app.set("trust proxy", 1);

// Security headers. A custom Content-Security-Policy is required because the
// app loads Bootstrap/Font Awesome from CDNs and images from Cloudinary/Unsplash.
const scriptSrc = ["https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"];
const styleSrc = [
  "https://cdn.jsdelivr.net",
  "https://cdnjs.cloudflare.com",
];
const connectSrc = ["https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"];
const imgSrc = [
  "blob:",
  "data:",
  "https://res.cloudinary.com",
  "https://images.unsplash.com",
  "https://cdnjs.cloudflare.com", // Leaflet marker icons
  "https://*.tile.openstreetmap.org", // OSM map tiles
];
const fontSrc = ["https://cdnjs.cloudflare.com", "https://cdn.jsdelivr.net"];

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", ...scriptSrc],
        styleSrc: ["'self'", "'unsafe-inline'", ...styleSrc],
        connectSrc: ["'self'", ...connectSrc],
        imgSrc: ["'self'", ...imgSrc],
        fontSrc: ["'self'", ...fontSrc],
        objectSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

app.use(express.static(path.join(__dirname, "public/js")));
app.use(express.static(path.join(__dirname, "public/css")));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride("_method"));
app.use(mongoSanitize); // strip MongoDB operators from user input

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Rate limiting: a general limiter for all routes, and a stricter one for auth.
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test", // don't throttle the test suite
});
app.use(generalLimiter);


const sessionOptions = {
  store: MongoStore.create({
    mongoUrl: dbUrl,
    crypto: {
      secret: process.env.SECRET, 
    },
    touchAfter: 24 * 3600,
  }),
  secret: process.env.SECRET,
  resave: false,
  saveUninitialized: false, // don't create sessions for anonymous visitors
  cookie: {
    httpOnly: true, // not readable by client-side JS (XSS mitigation)
    secure: process.env.NODE_ENV === "production", // HTTPS-only in production
    sameSite: "lax", // CSRF mitigation for cross-site requests
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days (relative, evaluated per session)
  },
};



app.use(session(sessionOptions));
app.use(flash());

app.use(passport.initialize());
app.use(passport.session());

passport.use(new LocalStrategy(User.authenticate()));
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

// Google OAuth — only registered when credentials are present, so the app runs
// fine without them. Set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET to enable.
const oauthEnabled = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);
if (oauthEnabled) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL:
          process.env.GOOGLE_CALLBACK_URL ||
          "http://localhost:3000/auth/google/callback",
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value;
          // Link by googleId first, then by email, else create a new account.
          let user =
            (await User.findOne({ googleId: profile.id })) ||
            (email ? await User.findOne({ email }) : null);
          if (!user) {
            user = new User({
              username: email ? email.split("@")[0] : `google_${profile.id}`,
              email: email || `${profile.id}@google.local`,
              googleId: profile.id,
              isVerified: true, // Google has already verified the email
            });
            await user.save();
          } else if (!user.googleId) {
            user.googleId = profile.id;
            user.isVerified = true;
            await user.save();
          }
          return done(null, user);
        } catch (err) {
          return done(err);
        }
      }
    )
  );
}

app.use((req, res, next) => {
  res.locals.currentUser = req.user;
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  res.locals.oauthEnabled = oauthEnabled;
  next();
});

// Health check for deployment platforms / uptime monitors.
app.get("/health", (req, res) => {
  const dbState = mongoose.connection.readyState; // 1 = connected
  res.status(dbState === 1 ? 200 : 503).json({
    status: dbState === 1 ? "ok" : "degraded",
    db: dbState === 1 ? "connected" : "disconnected",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.get("/", (req, res) => res.redirect("/listings"));

app.use("/listings", listingRoutes);
app.use("/listings/:id/reviews", reviewRoutes);
app.use("/", bookingRoutes);
app.use("/", userRoutes);

app.use((req, res, next) => {
  next(new ExpressError("Page Not Found", 404));
});

app.use((err, req, res, next) => {
  const { statusCode = 500 } = err;
  if (!err.message) err.message = "Something went wrong!";
  // Log the full error server-side for debugging (quiet during tests).
  if (process.env.NODE_ENV !== "test") console.error(err);
  const isDev = process.env.NODE_ENV !== "production";
  res.status(statusCode).render("error", { err, isDev });
});

export default app;
