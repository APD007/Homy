import { User } from "../models/user.js";
import sendMail from "../utils/mailer.js";
import { createToken, hashToken } from "../utils/tokens.js";

const HOUR = 1000 * 60 * 60;

function baseUrl(req) {
  return `${req.protocol}://${req.get("host")}`;
}

async function sendVerificationEmail(req, user) {
  const { raw, hash } = createToken();
  user.verifyToken = hash;
  user.verifyExpires = new Date(Date.now() + 24 * HOUR);
  await user.save();

  const link = `${baseUrl(req)}/verify/${raw}`;
  await sendMail({
    to: user.email,
    subject: "Verify your Homy account",
    text: `Welcome to Homy! Confirm your email: ${link}`,
    html: `<p>Welcome to Homy!</p><p><a href="${link}">Click here to verify your email</a>. This link expires in 24 hours.</p>`,
  });
}

export const renderSignup = (req, res) => {
  res.render("users/signup");
};

export const signUp = async (req, res, next) => {
  try {
    const { username, password, email } = req.body;
    const user = new User({ username, email });
    const registeredUser = await User.register(user, password);
    await sendVerificationEmail(req, registeredUser);
    req.login(registeredUser, (err) => {
      if (err) return next(err);
      req.flash(
        "success",
        "Welcome to Homy! Please check your email to verify your account."
      );
      res.redirect("/listings");
    });
  } catch (e) {
    req.flash("error", e.message);
    res.redirect("/signup");
  }
};

export const renderLogin = (req, res) => {
  res.render("users/login");
};

export const successLogin = (req, res) => {
  req.flash("success", "Welcome back!");
  const redirectUrl = res.locals.redirectUrl || "/listings";
  delete req.session.redirectUrl;
  res.redirect(redirectUrl);
};

export const logOut = (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    req.flash("success", "Logged out successfully.");
    res.redirect("/listings");
  });
};

// ---- Email verification ----

export const verifyEmail = async (req, res) => {
  const hash = hashToken(req.params.token);
  const user = await User.findOne({
    verifyToken: hash,
    verifyExpires: { $gt: new Date() },
  });
  if (!user) {
    req.flash("error", "Verification link is invalid or has expired.");
    return res.redirect("/listings");
  }
  user.isVerified = true;
  user.verifyToken = undefined;
  user.verifyExpires = undefined;
  await user.save();
  req.flash("success", "Email verified — thank you!");
  res.redirect("/listings");
};

export const resendVerification = async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    req.flash("error", "User not found.");
    return res.redirect("/listings");
  }
  if (user.isVerified) {
    req.flash("success", "Your email is already verified.");
    return res.redirect("/listings");
  }
  await sendVerificationEmail(req, user);
  req.flash("success", "Verification email sent. Please check your inbox.");
  res.redirect("/listings");
};

// ---- Password reset ----

export const renderForgot = (req, res) => {
  res.render("users/forgot");
};

export const forgotPassword = async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  // Always respond the same way to avoid leaking which emails are registered.
  if (user) {
    const { raw, hash } = createToken();
    user.resetPasswordToken = hash;
    user.resetPasswordExpires = new Date(Date.now() + HOUR); // 1 hour
    await user.save();

    const link = `${baseUrl(req)}/reset/${raw}`;
    await sendMail({
      to: user.email,
      subject: "Reset your Homy password",
      text: `Reset your password: ${link}`,
      html: `<p>You requested a password reset.</p><p><a href="${link}">Click here to reset your password</a>. This link expires in 1 hour. If you didn't request this, ignore this email.</p>`,
    });
  }

  req.flash(
    "success",
    "If that email is registered, a reset link has been sent."
  );
  res.redirect("/login");
};

export const renderReset = async (req, res) => {
  const hash = hashToken(req.params.token);
  const user = await User.findOne({
    resetPasswordToken: hash,
    resetPasswordExpires: { $gt: new Date() },
  });
  if (!user) {
    req.flash("error", "Password reset link is invalid or has expired.");
    return res.redirect("/forgot");
  }
  res.render("users/reset", { token: req.params.token });
};

export const resetPassword = async (req, res, next) => {
  const hash = hashToken(req.params.token);
  const user = await User.findOne({
    resetPasswordToken: hash,
    resetPasswordExpires: { $gt: new Date() },
  });
  if (!user) {
    req.flash("error", "Password reset link is invalid or has expired.");
    return res.redirect("/forgot");
  }

  const { password } = req.body;
  if (!password || password.length < 6) {
    req.flash("error", "Password must be at least 6 characters.");
    return res.redirect(`/reset/${req.params.token}`);
  }

  // passport-local-mongoose helper: re-hashes and stores the new password.
  await user.setPassword(password);
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  req.login(user, (err) => {
    if (err) return next(err);
    req.flash("success", "Password reset successful. You are now logged in.");
    res.redirect("/listings");
  });
};
