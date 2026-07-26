# 🏡 Homy

An Airbnb-style full-stack web application for creating, viewing, editing, and deleting property listings — with user authentication, ownership-based authorization, reviews with star ratings, cloud image uploads, full-text search, an interactive map, and a nights-based booking system.

Built with **Node.js, Express 5, MongoDB (Mongoose), EJS, and Bootstrap 5**.

## 🚀 Live Demo

**[homy-6w27.onrender.com](https://homy-6w27.onrender.com)**

> Try it with the demo account — **username:** `demo` · **password:** `demo1234`
> Hosted on Render's free tier, so the first request after a period of inactivity may take ~30s to wake the server.

---

## 📋 Table of Contents

- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Database Seeding](#database-seeding)
- [Testing](#-testing)
- [Docker](#-docker)
- [Available Scripts](#-available-scripts)
- [Routes](#-routes)
- [Project Structure](#-project-structure)
- [Roadmap](#-roadmap)
- [License](#-license)

---

## ✨ Features

Everything listed here is actually implemented in this codebase.

### Core
- **User Authentication** — Sign up, log in, and log out using Passport.js (`passport-local`) with session-based auth stored in MongoDB.
- **Property Listings (CRUD)** — Create, read, update, and delete listings with Cloudinary image uploads (via Multer).
- **Reviews & Ratings** — Authenticated users can post and delete 1–5 star reviews.
- **Authorization** — Only a listing's owner can edit/delete it; only a review's author can delete it.
- **Server-side Validation** — Joi schema validation on listings, reviews, and bookings, with centralized error handling via a custom `ExpressError`.
- **Cascade Delete** — Deleting a listing removes its associated reviews (Mongoose middleware).
- **Flash Messages & Persistent Sessions** — Feedback across redirects (`connect-flash`); sessions persisted with `connect-mongo`.

### Search & Discovery
- **Full-text Search** — Regex search (ReDoS-safe escaping) across title, location, and country.
- **Filtering & Sorting** — Filter by country and price range; sort by newest or price (asc/desc).
- **Pagination** — 9 listings per page, with an empty-state view and result counts.
- **Interactive Map** — All geocoded listings plotted on a Leaflet + OpenStreetMap map (keyless), with clickable popups; a mini-map on each listing's detail page. Listings are geocoded via OSM Nominatim.

### Bookings
- **Nights-based Booking** — Reserve a listing for a date range with guest count; price computed as nights × per-night price.
- **Availability / Overlap Checks** — Rejects overlapping bookings, past check-in dates, and owners booking their own listing.
- **My Bookings** — View and cancel your bookings (soft-delete via status).

### Security
- **Helmet + custom CSP** — Content-Security-Policy scoped to the CDNs and image hosts the app actually uses.
- **Rate Limiting** — General limiter app-wide plus a stricter limiter on auth routes.
- **NoSQL Injection Sanitization** — Custom Express-5-safe middleware strips MongoDB operators from user input.
- **Hardened Sessions** — `httpOnly`, `sameSite`, and `secure` (in production) cookies; `trust proxy` for correct behavior behind a host like Render.

### Authentication Extras
- **Password Reset** — Crypto token (hashed at rest), 1-hour expiry, no user enumeration.
- **Email Verification** — Token-based email verification with resend support (emails sent via SMTP, or logged in dev).
- **Google OAuth** — "Continue with Google" sign-in (enabled automatically when credentials are configured).

### Ops
- **Health Check** — `GET /health` reports server uptime and DB connection status (used by the deploy platform).
- **Automated Tests** — Jest + Supertest with an in-memory MongoDB.
- **Docker** — Multi-stage-friendly `Dockerfile` (non-root user, healthcheck) and `docker-compose.yml`.
- **CI** — GitHub Actions runs lint + tests on every push/PR.

---

## 🛠 Tech Stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js (ESM) |
| Framework | Express 5 |
| Database | MongoDB + Mongoose |
| Auth | Passport.js (`passport-local`, `passport-local-mongoose`, `passport-google-oauth20`) |
| Sessions | `express-session` + `connect-mongo` |
| Uploads | Cloudinary + Multer (`multer-storage-cloudinary`) |
| Templating | EJS + `ejs-mate` |
| Validation | Joi |
| Security | Helmet, `express-rate-limit`, custom NoSQL sanitizer |
| Maps | Leaflet + OpenStreetMap (Nominatim geocoding) |
| Email | Nodemailer |
| Styling | Bootstrap 5 |
| Testing | Jest, Supertest, `mongodb-memory-server` |
| Tooling | ESLint, Prettier |
| DevOps | Docker, docker-compose, GitHub Actions |
| Hosting | Render (app) + MongoDB Atlas (database) |

---

## 🏗 Getting Started

### Prerequisites

- Node.js **v18+** (developed on v22/v24)
- npm
- A MongoDB instance — either:
  - **Local:** MongoDB Community Server running on `mongodb://127.0.0.1:27017`, or
  - **Cloud:** a MongoDB Atlas cluster
- A free [Cloudinary](https://cloudinary.com/) account (for image uploads)

### Installation

```bash
# 1. Clone the repo
git clone https://github.com/APD007/Homy.git
cd Homy

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env      # then edit .env with your own values

# 4. (Optional) Seed the database with sample listings
npm run seed

# 5. Start the server
npm start
```

Then open **http://localhost:3000**.

### Environment Variables

Copy `.env.example` to `.env` and fill in your values (see `.env.example` for the full list, including optional SMTP and Google OAuth settings):

```env
ATLASDB_URL=mongodb://127.0.0.1:27017/homy
SECRET=a_long_random_string
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
NODE_ENV=development
```

> ⚠️ **Never commit your real `.env`.** It is gitignored. If credentials were ever exposed, rotate them immediately.

### Database Seeding

The seed script creates a demo user (`demo` / `demo1234`), wipes the `listings` collection, and inserts sample listings owned by that user (geocoding each one, which takes ~30s):

```bash
npm run seed
```

---

## 🧪 Testing

```bash
npm test
```

Runs the Jest + Supertest suite against an in-memory MongoDB — no external database required. Coverage includes the health check, auth (including a NoSQL-injection rejection test), search/filter/pagination, authorization rules, bookings, and password reset / email verification.

---

## 🐳 Docker

```bash
docker compose up --build
```

Brings up MongoDB and the app together. The app image runs as a non-root user and exposes the `/health` healthcheck. Provide the required environment variables (e.g. via a `.env` file) before starting.

---

## 📜 Available Scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the server (`node server.js`) |
| `npm run dev` | Start the server (same as `start`) |
| `npm run seed` | Seed the database with sample listings |
| `npm test` | Run the Jest + Supertest suite (in-memory MongoDB) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Lint with ESLint |
| `npm run format` | Format with Prettier |

---

## 🌐 Routes

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/` | – | Redirects to `/listings` |
| GET | `/health` | – | Health check (JSON) |
| GET | `/listings` | – | List/search properties (filters, sort, pagination) |
| GET | `/listings/map` | – | Map view (GeoJSON of all geocoded listings) |
| GET | `/listings/new` | ✅ | New-listing form |
| POST | `/listings` | ✅ | Create a listing (image upload) |
| GET | `/listings/:id` | – | Listing details + reviews + mini-map |
| GET | `/listings/:id/edit` | ✅ owner | Edit form |
| PUT | `/listings/:id` | ✅ owner | Update a listing |
| DELETE | `/listings/:id` | ✅ owner | Delete a listing |
| POST | `/listings/:id/reviews` | ✅ | Add a review |
| DELETE | `/listings/:id/reviews/:reviewId` | ✅ author | Delete a review |
| POST | `/listings/:id/bookings` | ✅ | Book a listing |
| GET | `/bookings` | ✅ | My bookings |
| DELETE | `/bookings/:bookingId` | ✅ booker | Cancel a booking |
| GET · POST | `/signup` | – | Register |
| GET · POST | `/login` | – | Log in |
| GET | `/logout` | – | Log out |
| GET · POST | `/forgot` | – | Request a password reset |
| GET · POST | `/reset/:token` | – | Reset password |
| GET | `/verify/:token` | – | Verify email |
| POST | `/resend-verification` | ✅ | Resend verification email |
| GET | `/auth/google` · `/auth/google/callback` | – | Google OAuth (when configured) |

---

## 📁 Project Structure

```
Homy/
├── server.js              # Entry point: connects to DB, then starts the server
├── app.js                 # Express app: config, middleware, routes, error handling
├── cloudinary/            # Cloudinary + Multer storage config
├── controllers/           # Route handlers (listings, reviews, users, bookings)
├── init/                  # Database seed script + sample data
├── middleware/            # Auth, authorization, validation & sanitization
├── models/                # Mongoose schemas (Listing, Review, User, Booking)
├── public/                # Static assets (CSS/JS)
├── routes/                # Express routers
├── tests/                 # Jest + Supertest suites
├── utils/                 # ExpressError, wrapAsync, Joi schemas, geocode, mailer, tokens
├── views/                 # EJS templates + partials
├── Dockerfile             # Container image
├── docker-compose.yml     # App + MongoDB for local containers
├── render.yaml            # Render deployment blueprint
└── .github/workflows/     # GitHub Actions CI
```

---

## 🗺 Roadmap

Completed:

- [x] Search, location/price filters, and pagination
- [x] Security hardening: Helmet, rate limiting, input sanitization, secure cookies
- [x] Automated tests (Jest + Supertest)
- [x] Docker + docker-compose
- [x] CI via GitHub Actions
- [x] Password reset & email verification
- [x] Bookings with availability checks
- [x] Interactive map (Leaflet + OpenStreetMap)
- [x] Live production deployment (Render + MongoDB Atlas)

Future ideas:

- [ ] CSRF protection
- [ ] Booking calendar UI with blocked-out unavailable dates
- [ ] Payment integration
- [ ] Wishlists / favourites

---

## 📄 License

ISC
