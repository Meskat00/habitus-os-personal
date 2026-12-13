import { defineConfig } from "vitest/config";

// Firestore security-rules tests. Run with `npm run test:rules`, which starts the emulator.
export default defineConfig({
  test: {
    include: ["tests/rules/**/*.test.js"],
    environment: "node",
    testTimeout: 20000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
