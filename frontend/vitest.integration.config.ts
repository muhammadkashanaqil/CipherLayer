import { defineConfig } from "vitest/config";

// End-to-end tests against a RUNNING backend (http://localhost:8000). Run with: npm run test:integration
export default defineConfig({
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "http://localhost:5173/" } },   // pretend to be the frontend: real CORS rules apply
    globals: true,
    include: ["src/test/**/*.integration.test.ts"],
    testTimeout: 60_000,
  },
});
