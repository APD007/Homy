import mongoose from "mongoose";
import passportLocalMongoose from "passport-local-mongoose";

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  isVerified: { type: Boolean, default: false },
  // Password-reset flow (store only a HASH of the token, never the raw value).
  resetPasswordToken: String,
  resetPasswordExpires: Date,
  // Email-verification flow.
  verifyToken: String,
  verifyExpires: Date,
  // Set for accounts created via OAuth (no local password).
  googleId: String,
});

userSchema.plugin(passportLocalMongoose);

export const User = mongoose.models.User || mongoose.model("User", userSchema);
