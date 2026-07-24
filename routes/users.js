import express from "express";
import passport from "passport";
import rateLimit from "express-rate-limit";
import wrapAsync from "../utils/wrapAsync.js";
import { saveRedirectUrl, isLoggedIn } from "../middleware/isLoggedIn.js";
import {
  renderSignup,
  signUp,
  renderLogin,
  successLogin,
  logOut,
  verifyEmail,
  resendVerification,
  renderForgot,
  forgotPassword,
  renderReset,
  resetPassword,
} from "../controllers/user.js";

const router = express.Router();

// Stricter limiter for auth endpoints to slow down brute-force / credential
// stuffing: 10 attempts per 15 minutes per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: "Too many attempts. Please try again in 15 minutes.",
  skip: () => process.env.NODE_ENV === "test", // don't throttle the test suite
});

router.get("/signup", renderSignup);

router.post("/signup", authLimiter, wrapAsync(signUp));

router.get("/login", renderLogin);

router.post(
  "/login",
  authLimiter,
  saveRedirectUrl,
  passport.authenticate("local", {
    failureFlash: true,
    failureRedirect: "/login",
  }),
  successLogin
);

router.get("/logout", logOut);

// ---- Google OAuth (only active when credentials are configured) ----
const oauthEnabled = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);
if (oauthEnabled) {
  router.get(
    "/auth/google",
    passport.authenticate("google", { scope: ["profile", "email"] })
  );
  router.get(
    "/auth/google/callback",
    saveRedirectUrl,
    passport.authenticate("google", {
      failureFlash: true,
      failureRedirect: "/login",
    }),
    successLogin
  );
}

// ---- Email verification ----
router.get("/verify/:token", wrapAsync(verifyEmail));
router.post("/resend-verification", isLoggedIn, wrapAsync(resendVerification));

// ---- Password reset ----
router.get("/forgot", renderForgot);
router.post("/forgot", authLimiter, wrapAsync(forgotPassword));
router.get("/reset/:token", wrapAsync(renderReset));
router.post("/reset/:token", authLimiter, wrapAsync(resetPassword));

export default router;
