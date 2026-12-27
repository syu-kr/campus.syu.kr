import { availableParallelism } from "node:os";
import path from "node:path";
import { configDefaults, defineConfig } from "vitest/config";

const localWindows = process.platform === "win32" && !process.env.CI;

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname),
    },
  },
  test: {
    maxWorkers: localWindows ? Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2))) : undefined,
    exclude: [...configDefaults.exclude, ".cache/**", "output/**", ".playwright-mcp/**"],
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    restoreMocks: true,
  },
});
