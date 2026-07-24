import request from "supertest";
import { startDB } from "./helpers/db.js";

let app;

beforeAll(async () => {
  await startDB();
  app = (await import("../app.js")).default;
});

describe("GET /health", () => {
  it("reports ok status and a connected database", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.db).toBe("connected");
    expect(typeof res.body.uptime).toBe("number");
  });
});

describe("GET /", () => {
  it("redirects to /listings", async () => {
    const res = await request(app).get("/");
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/listings");
  });
});

describe("unknown route", () => {
  it("returns 404", async () => {
    const res = await request(app).get("/this-does-not-exist");
    expect(res.status).toBe(404);
  });
});
