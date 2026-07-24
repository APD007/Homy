import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

// A single shared in-memory MongoDB instance for the whole test run.
// Tests run with --runInBand, so a module-level singleton is safe and fast.
let mongod;

export async function startDB() {
  if (!mongod) {
    mongod = await MongoMemoryServer.create();
    // app.js reads these at import time, so they MUST be set before importing it.
    process.env.ATLASDB_URL = mongod.getUri();
    process.env.SECRET = process.env.SECRET || "test-secret";
    process.env.NODE_ENV = "test";
    await mongoose.connect(process.env.ATLASDB_URL);
  }
  return mongoose;
}

// NOTE: intentionally no per-suite stop. With --runInBand every suite shares
// one process and one imported app instance; the app's session store binds to
// ATLASDB_URL at import time, so tearing the DB down between suites would break
// the ones that run later. The single in-memory server is cleaned up on process
// exit (Jest runs with --forceExit).

export async function clearDB() {
  const { collections } = mongoose.connection;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}
