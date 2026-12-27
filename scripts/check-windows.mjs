import { spawnSync } from "node:child_process";

// Delegate to the canonical check without relying on the user's npm script shell.
const npm = process.env.npm_execpath;
if (!npm) throw new Error("Use npm run check:windows");

const result = spawnSync(process.execPath, [npm, "run", "check"], {
  stdio: "inherit",
  env: { ...process.env, SYU_CHECK_SERIAL: "1" },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
