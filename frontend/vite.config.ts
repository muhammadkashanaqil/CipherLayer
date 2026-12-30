import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
  test: {
    environment: "jsdom",
    globals: true,
    maxWorkers: 2, // Limit parallel jsdom instances on smaller machines.
    setupFiles: "./src/test/setup.ts",
    css: false,
    exclude: [...configDefaults.exclude, "**/*.integration.test.ts"],
  },
});
