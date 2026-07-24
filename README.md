# 🏡 Homy

An Airbnb-style full-stack web application for creating, viewing, editing, and deleting property listings — complete with user authentication, ownership-based authorization, reviews with star ratings, and cloud image uploads.

Built with **Node.js, Express 5, MongoDB (Mongoose), EJS, and Bootstrap 5**.

---

## 📋 Table of Contents

- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Database Seeding](#database-seeding)
- [Available Scripts](#-available-scripts)
- [Routes](#-routes)
- [Project Structure](#-project-structure)
- [Roadmap](#-roadmap)
- [License](#-license)

---

## ✨ Features

Everything listed here is actually implemented in this codebase:

- **User Authentication** — Sign up, log in, and log out using Passport.js (`passport-local`) with session-based auth.
- **Property Listings (CRUD)** — Create, read, update, and delete listings.
- **Cloud Image Upload** — Images uploaded to Cloudinary via Multer.
- **Reviews & Ratings** — Authenticated users can post and delete reviews with 1–5 star ratings.
- **Authorization** — Only a listing's owner can edit/delete it; only a review's author can delete it.
- **Server-side Validation** — Joi schema validation on listings and reviews, plus centralized error handling with a custom `ExpressError`.
- **Persistent Sessions** — Sessions stored in MongoDB via `connect-mongo`.
- **Flash Messages** — Success/error feedback across redirects via `connect-flash`.
- **Cascade Delete** — Deleting a listing removes its associated reviews (Mongoose middleware).
- **Health Check** — `GET /health` reports server uptime and DB connection status.
- **Responsive UI** — Bootstrap 5 layout with reusable EJS partials.

> **Not yet implemented** (see [Roadmap](#-roadmap)): search/filtering, pagination, rate limiting, tests, and a public production deployment.

---

## 🛠 Tech Stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js (ESM) |
| Framework | Express 5 |
| Database | MongoDB + Mongoose |
| Auth | Passport.js (`passport-local`, `passport-local-mongoose`) |
| Sessions | `express-session` + `connect-mongo` |
| Uploads | Cloudinary + Multer (`multer-storage-cloudinary`) |
| Templating | EJS + `ejs-mate` |
| Validation | Joi |
| Styling | Bootstrap 5 |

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
git clone https://github.com/<your-username>/homy.git
cd homy

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env      # then edit .env with your own values

# 4. (Optional) Seed the database with sample listings
node init/index.js

# 5. Start the server
npm start
```

Then open **http://localhost:3000**.

### Environment Variables

Copy `.env.example` to `.env` and fill in your values:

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

The seed script wipes the `listings` collection and inserts sample data:

```bash
node init/index.js
```

> Note: seeded listings reference a hard-coded owner id in `init/index.js`. Update it to a real user `_id` from your database if you want ownership actions to work on seeded data.

---

## 📜 Available Scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the server (`node app.js`) |
| `npm run dev` | Start the server (same as `start`) |

---

## 🌐 Routes

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/` | – | Home — all listings |
| GET | `/health` | – | Health check (JSON) |
| GET | `/listings` | – | List all properties |
| GET | `/listings/new` | ✅ | New-listing form |
| POST | `/listings` | ✅ | Create a listing (image upload) |
| GET | `/listings/:id` | – | Listing details + reviews |
| GET | `/listings/:id/edit` | ✅ owner | Edit form |
| PUT | `/listings/:id` | ✅ owner | Update a listing |
| DELETE | `/listings/:id` | ✅ owner | Delete a listing |
| POST | `/listings/:id/reviews` | ✅ | Add a review |
| DELETE | `/listings/:id/reviews/:reviewId` | ✅ author | Delete a review |
| GET | `/signup` · POST `/signup` | – | Register |
| GET | `/login` · POST `/login` | – | Log in |
| GET | `/logout` | – | Log out |

---

## 📁 Project Structure

```
Homy/
├── app.js                 # App entry: config, middleware, routes, error handling
├── cloudinary/            # Cloudinary + Multer storage config
├── controllers/           # Route handlers (listings, reviews, users)
├── init/                  # Database seed script + sample data
├── middleware/            # Auth, authorization & validation middleware
├── models/                # Mongoose schemas (Listing, Review, User)
├── public/css/            # Stylesheets
├── routes/                # Express routers
├── utils/                 # ExpressError, wrapAsync, Joi schemas
└── views/                 # EJS templates + partials
```

---

## 🗺 Roadmap

Planned improvements (in priority order):

- [ ] Search, location/price filters, and pagination
- [ ] Security hardening: Helmet, rate limiting, CSRF, input sanitization, secure cookies
- [ ] Automated tests (Jest + Supertest)
- [ ] Docker + docker-compose
- [ ] CI/CD via GitHub Actions
- [ ] Password reset & email verification
- [ ] Live production deployment

---

## 📄 License

ISC
