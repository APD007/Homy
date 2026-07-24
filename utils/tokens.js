import crypto from "crypto";

// Generate a URL-safe random token and its SHA-256 hash.
// The raw token goes in the email link; only the hash is stored in the DB,
// so a database leak can't be used to hijack the reset/verify flow.
export function createToken() {
  const raw = crypto.randomBytes(32).toString("hex");
  const hash = hashToken(raw);
  return { raw, hash };
}

export function hashToken(raw) {
  return crypto.createHash("sha256").update(raw).digest("hex");
}
