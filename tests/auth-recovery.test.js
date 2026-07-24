import request from "supertest";
import { startDB, clearDB } from "./helpers/db.js";

let app, User, testOutbox;

beforeAll(async () => {
  await startDB();
  app = (await import("../app.js")).default;
  User = (await import("../models/user.js")).User;
  testOutbox = (await import("../utils/mailer.js")).testOutbox;
});

beforeEach(async () => {
  await clearDB();
  testOutbox.length = 0; // reset captured emails
});

const creds = { username: "bob", email: "bob@example.com", password: "password123" };

function lastLinkToken(kind) {
  const mail = [...testOutbox].reverse().find((m) => (m.text || "").includes(`/${kind}/`));
  if (!mail) return null;
  const match = (mail.text || "").match(new RegExp(`/${kind}/([a-f0-9]+)`));
  return match ? match[1] : null;
}

describe("Email verification", () => {
  it("sends a verification email on signup", async () => {
    await request(app).post("/signup").type("form").send(creds);
    const mail = testOutbox.find((m) => m.subject.includes("Verify"));
    expect(mail).toBeDefined();
    expect(mail.to).toBe(creds.email);
    const user = await User.findOne({ email: creds.email });
    expect(user.isVerified).toBe(false);
  });

  it("verifies the email when the token link is visited", async () => {
    await request(app).post("/signup").type("form").send(creds);
    const token = lastLinkToken("verify");
    expect(token).toBeTruthy();

    const res = await request(app).get(`/verify/${token}`);
    expect(res.status).toBe(302);

    const user = await User.findOne({ email: creds.email });
    expect(user.isVerified).toBe(true);
  });

  it("rejects an invalid verification token", async () => {
    await request(app).post("/signup").type("form").send(creds);
    const res = await request(app).get(`/verify/deadbeef`);
    expect(res.status).toBe(302);
    const user = await User.findOne({ email: creds.email });
    expect(user.isVerified).toBe(false);
  });
});

describe("Password reset", () => {
  it("emails a reset link for a known address (and stays generic)", async () => {
    await request(app).post("/signup").type("form").send(creds);
    testOutbox.length = 0;

    const res = await request(app).post("/forgot").type("form").send({ email: creds.email });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/login");

    const mail = testOutbox.find((m) => m.subject.includes("Reset"));
    expect(mail).toBeDefined();
    expect(mail.to).toBe(creds.email);
  });

  it("does not reveal whether an unknown email exists (no email sent)", async () => {
    const res = await request(app).post("/forgot").type("form").send({ email: "nobody@example.com" });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/login");
    expect(testOutbox).toHaveLength(0);
  });

  it("resets the password with a valid token and logs the user in", async () => {
    await request(app).post("/signup").type("form").send(creds);
    testOutbox.length = 0;
    await request(app).post("/forgot").type("form").send({ email: creds.email });
    const token = lastLinkToken("reset");
    expect(token).toBeTruthy();

    const res = await request(app)
      .post(`/reset/${token}`)
      .type("form")
      .send({ password: "newpass456" });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/listings");

    // Old password should fail, new password should work.
    const bad = await request(app)
      .post("/login")
      .type("form")
      .send({ username: creds.username, password: creds.password });
    expect(bad.headers.location).toBe("/login");

    const good = await request(app)
      .post("/login")
      .type("form")
      .send({ username: creds.username, password: "newpass456" });
    expect(good.headers.location).toBe("/listings");
  });

  it("rejects a reset with an invalid token", async () => {
    const res = await request(app)
      .post(`/reset/deadbeef`)
      .type("form")
      .send({ password: "whatever123" });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/forgot");
  });
});
