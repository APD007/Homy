// NoSQL-injection sanitizer (Express 5 safe).
//
// Attackers can send payloads like `username[$gt]=` or keys containing "."
// to smuggle MongoDB query operators into req.body/params/query. This strips
// any key that begins with "$" or contains "." — mutating objects IN PLACE,
// because in Express 5 `req.query` is a read-only getter that cannot be
// reassigned (the reason `express-mongo-sanitize` crashes on Express 5).

function scrub(obj) {
  if (!obj || typeof obj !== "object") return;
  for (const key of Object.keys(obj)) {
    if (key.startsWith("$") || key.includes(".")) {
      delete obj[key];
      continue;
    }
    const value = obj[key];
    if (value && typeof value === "object") scrub(value);
  }
}

export default function mongoSanitize(req, res, next) {
  scrub(req.body);
  scrub(req.params);
  // req.query is a getter in Express 5 — mutate its contents, don't reassign.
  try {
    scrub(req.query);
  } catch {
    /* query is read-only in some setups; body/params cover the auth surface */
  }
  next();
}
