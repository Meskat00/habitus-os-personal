import { defineConfig } from "vitest/config";

// Unit tests load the real app scripts into jsdom (see tests/helpers/load-app.js).
export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.js"],
    environment: "node",
    testTimeout: 20000,
  },
});
