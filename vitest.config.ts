import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    // Server code is tested without a browser: the Claude library refuses to run in one.
    projects: [
      {
        extends: true,
        test: {
          name: "screens",
          environment: "jsdom",
          setupFiles: ["./src/test/setup.ts"],
          include: ["src/**/*.{test,spec}.tsx"],
        },
      },
      {
        extends: true,
        test: { name: "server", environment: "node", include: ["src/**/*.{test,spec}.ts"] },
      },
    ],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
