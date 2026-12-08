import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // Emulator integration tests run only via `npm run test:emulator` (npm sets npm_lifecycle_event).
    exclude: process.env.npm_lifecycle_event === "test:emulator" ? [] : ["src/**/*.emulator.test.ts"],
    css: false,
  },
});
