import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { runDailyNotificationEntry } from "./send-daily-notification";

const mocks = vi.hoisted(() => ({ send: vi.fn(), store: vi.fn(), run: vi.fn(), inspect: vi.fn(), db: vi.fn() }));
vi.mock("../lib/server/daily-push-scheduled", () => ({
  PRODUCTION_DAILY_PUSH_ORIGIN: "https://campus.syu.kr",
  createDailyPushSender: mocks.send,
  dailyPushDefaults: { now: () => Date.now() },
  inspectDailyPushSources: mocks.inspect,
  runScheduledDailyPush: mocks.run,
}));
vi.mock("../lib/server/daily-push-store", () => ({ createDailyPushStore: mocks.store }));
vi.mock("../lib/server/crawl-data", () => ({ readDailyCrawlDataJson: async () => [] }));
vi.mock("./firebase-admin", () => ({ admin: {}, initializeScriptFirestore: mocks.db }));

const liveManualEnv = {
  DAILY_PUSH_SCHEDULER_MODE: "cloud",
  GITHUB_EVENT_NAME: "workflow_dispatch",
  DAILY_PUSH_SLOT_DATE: "2026-12-07",
  GITHUB_ACTIONS: "true",
  GITHUB_REPOSITORY: "syu-kr/campus.syu.kr",
  GITHUB_REF: "refs/heads/main",
  DRY_RUN: "false",
  API_URL: "https://campus.syu.kr",
  PUSH_API_KEY: "fixture-key",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-06T23:01:00Z"));
  vi.stubEnv("PUSH_COPY_AI_ENABLED", "false");
});

afterEach(() => vi.unstubAllEnvs());

it("preserves the default manual dry-run behavior without a slot", async () => {
  await expect(runDailyNotificationEntry({ DRY_RUN: "true" })).resolves.toMatchObject({ dryRun: true });
  expect(mocks.run).not.toHaveBeenCalled();
  expect(mocks.db).not.toHaveBeenCalled();
});

it("makes the old cron observe-only when Cloud Scheduler owns live delivery", async () => {
  await expect(runDailyNotificationEntry({ ...liveManualEnv, GITHUB_EVENT_NAME: "schedule" })).resolves.toEqual({ status: "cloud-owned" });
  expect(mocks.send).not.toHaveBeenCalled();
  expect(mocks.db).not.toHaveBeenCalled();
});

it("requires an explicit current weekday slot and a canonical hosted manual run", async () => {
  await expect(runDailyNotificationEntry({ ...liveManualEnv, DAILY_PUSH_SLOT_DATE: "" })).rejects.toThrow("explicit weekday KST slot");
  await expect(runDailyNotificationEntry({ ...liveManualEnv, DAILY_PUSH_SLOT_DATE: "2026-12-04" })).rejects.toThrow("expired");
  await expect(runDailyNotificationEntry({ ...liveManualEnv, GITHUB_REF: "refs/heads/preview" })).rejects.toThrow("main branch");
  await expect(runDailyNotificationEntry({ ...liveManualEnv, API_URL: "https://staging.invalid" })).rejects.toThrow("production notification origin");
  expect(mocks.send).not.toHaveBeenCalled();
  expect(mocks.db).not.toHaveBeenCalled();
});

it("sends manual recovery through the same schedule core and fixed dedupe key", async () => {
  mocks.run.mockResolvedValueOnce("sent");
  await expect(runDailyNotificationEntry(liveManualEnv)).resolves.toEqual({ status: "sent" });
  expect(mocks.send).toHaveBeenCalledExactlyOnceWith("https://campus.syu.kr", "fixture-key");
  expect(mocks.run).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    koreaDate: "2026-12-07", targetDate: "2026-12-06", dedupeKey: "daily-summary:2026-12-07",
  }), expect.any(Object));
});
