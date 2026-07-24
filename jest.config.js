export default {
  testEnvironment: "node",
  transform: {}, // native ESM — no Babel transform
  testMatch: ["**/tests/**/*.test.js"],
  testTimeout: 60000, // first run downloads the in-memory Mongo binary
  verbose: true,
};
