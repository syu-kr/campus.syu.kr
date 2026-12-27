import { availableParallelism } from "node:os";
import path from "node:path";
import { configDefaults, defineConfig } from "vitest/config";

const localWindows = process.platform === "win32" && !process.env.CI;
const localWorkerLimit = process.env.SYU_CHECK_SERIAL === "1" ? 1 : 4;

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname),
    },
  },
  test: {
    maxWorkers: localWindows ? Math.max(1, Math.min(localWorkerLimit, Math.floor(availableParallelism() / 2))) : undefined,
    exclude: [...configDefaults.exclude, ".cache/**", "output/**", ".playwright-mcp/**"],
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    restoreMocks: true,
  },
});
