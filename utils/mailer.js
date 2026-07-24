import nodemailer from "nodemailer";

// In-memory outbox used by tests to assert on / read sent messages without
// touching a real mail server.
export const testOutbox = [];

let transporter = null;

// Lazily build a real SMTP transporter only when SMTP env vars are provided.
function getTransport() {
  if (transporter) return transporter;
  if (process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return transporter;
}

/**
 * Send an email. Behavior by environment:
 *  - test:        pushed to `testOutbox`, nothing is sent.
 *  - SMTP set:    sent via the configured SMTP server.
 *  - otherwise:   logged to the console (handy in local dev — the reset/verify
 *                 link is printed so you can click it without a mail server).
 */
export default async function sendMail({ to, subject, html, text }) {
  const from = process.env.MAIL_FROM || "Homy <no-reply@homy.local>";
  const message = { from, to, subject, html, text };

  if (process.env.NODE_ENV === "test") {
    testOutbox.push(message);
    return { queued: true };
  }

  const tx = getTransport();
  if (tx) {
    return tx.sendMail(message);
  }

  // Dev fallback: no SMTP configured — log the email so links are usable.
  console.log("\n📧 [dev email — no SMTP configured]");
  console.log(`   To: ${to}`);
  console.log(`   Subject: ${subject}`);
  console.log(`   ${text || html}\n`);
  return { logged: true };
}
