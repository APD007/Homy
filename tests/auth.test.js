import request from "supertest";
import { startDB, clearDB } from "./helpers/db.js";

let app;

beforeAll(async () => {
  await startDB();
  app = (await import("../app.js")).default;
});

beforeEach(async () => {
  await clearDB();
});

const creds = { username: "alice", email: "alice@example.com", password: "s3cret-pass" };

describe("Signup", () => {
  it("registers a new user and logs them in (redirect to /listings)", async () => {
    const res = await request(app).post("/signup").type("form").send(creds);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/listings");
    // session cookie should be set after auto-login
    expect(res.headers["set-cookie"]).toBeDefined();
  });

  it("rejects a duplicate username (redirects back to /signup)", async () => {
    await request(app).post("/signup").type("form").send(creds);
    const res = await request(app).post("/signup").type("form").send(creds);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/signup");
  });
});

describe("Login", () => {
  it("logs in with correct credentials", async () => {
    await request(app).post("/signup").type("form").send(creds);
    const agent = request.agent(app);
    const res = await agent
      .post("/login")
      .type("form")
      .send({ username: creds.username, password: creds.password });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/listings");
  });

  it("rejects wrong password (redirects to /login)", async () => {
    await request(app).post("/signup").type("form").send(creds);
    const res = await request(app)
      .post("/login")
      .type("form")
      .send({ username: creds.username, password: "wrong" });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/login");
  });

  it("is not fooled by a NoSQL-injection payload", async () => {
    await request(app).post("/signup").type("form").send(creds);
    // sanitizer should strip the $gt operator, so this must NOT authenticate
    const res = await request(app)
      .post("/login")
      .type("form")
      .send("username[$gt]=&password[$gt]=");
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/login");
  });
});
