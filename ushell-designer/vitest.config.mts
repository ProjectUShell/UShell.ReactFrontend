import { defineConfig } from "vitest/config";

// Tests of the designer (Vitest + React Testing Library on jsdom) and of its file server (node).
export default defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: ["./test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "server/**/*.test.js"],
    restoreMocks: true,
  },
});
