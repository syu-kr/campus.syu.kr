import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const suite = process.argv[2];
if (suite !== "notice-recovery" && suite !== "shuttle-cost") {
  throw new Error("Expected notice-recovery or shuttle-cost");
}

const report = `output/tests/${suite}.json`;
mkdirSync(path.dirname(report), { recursive: true });
const vitest = [
  "node_modules/vitest/vitest.mjs", "run", "--reporter=verbose", "--reporter=json",
  `--outputFile.json=${report}`,
];

function run(args, env) {
  const child = spawnSync(process.execPath, args, { env, stdio: "inherit" });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
}

if (suite === "notice-recovery") {
  const project = "demo-syu-notice-recovery";
  // Only forward runtime paths. Never pass the caller's Firebase credentials or project.
  const env = {};
  for (const name of [
    "PATH", "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "SystemRoot", "ComSpec",
    "PATHEXT", "TEMP", "TMP", "TMPDIR", "JAVA_HOME", "LANG", "FIREBASE_EMULATORS_PATH",
  ]) {
    if (process.env[name]) env[name] = process.env[name];
  }
  if (!process.env.npm_execpath) throw new Error("Use npm run test:notice-recovery:integration");
  const command = [
    "node", ...vitest, "--testTimeout=40000", "--hookTimeout=40000",
    "scripts/notice-source-recovery-storage.test.ts",
  ].join(" ");
  run([
    process.env.npm_execpath, "exec", "--yes", "--package=firebase-tools@15.30.2", "--",
    "firebase", "emulators:exec", "--project", project, "--only", "firestore,storage",
    "--config", "tests/notice-recovery/firebase.json", "--non-interactive", command,
  ], {
    ...env,
    CI: "true",
    XDG_CONFIG_HOME: path.resolve(".cache/notice-recovery"),
    METADATA_SERVER_DETECTION: "none",
    GOOGLE_CLOUD_PROJECT: project,
    PUBLIC_DATA_STORAGE_BUCKET: `${project}.appspot.com`,
    SYU_NOTICE_RECOVERY_EMULATORS: "1",
  });
} else {
  run([...vitest, "lib/server/shuttle-cost.benchmark.test.ts"], {
    ...process.env,
    SHUTTLE_BENCHMARK_OUTPUT: process.env.SHUTTLE_BENCHMARK_OUTPUT || "output/shuttle-cost.json",
  });
}

// A filtered Vitest run can exit successfully even if every test was skipped.
const result = JSON.parse(readFileSync(report, "utf8"));
if (!result.numPassedTests || result.numPassedTests !== result.numTotalTests) {
  throw new Error(`${suite} must run every test. See ${report}`);
}
