import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runDailyNotificationEntry } from "./send-daily-notification";

const mocks = vi.hoisted(() => ({ send: vi.fn(), store: vi.fn(), run: vi.fn(), inspect: vi.fn(), db: vi.fn(), readNotices: vi.fn() }));
vi.mock("../lib/server/daily-push-scheduled", () => ({
  PRODUCTION_DAILY_PUSH_ORIGIN: "https://campus.syu.kr",
  createDailyPushSender: mocks.send,
  dailyPushDefaults: { now: () => Date.now() },
  inspectDailyPushSources: mocks.inspect,
  runScheduledDailyPush: mocks.run,
}));
vi.mock("../lib/server/daily-push-store", () => ({ createDailyPushStore: mocks.store }));
vi.mock("../lib/server/crawl-data", () => ({ readDailyCrawlDataJson: mocks.readNotices }));
vi.mock("./firebase-admin", () => ({
  admin: { firestore: { Timestamp: { fromDate: (date: Date) => date, now: () => new Date() } } },
  initializeScriptFirestore: mocks.db,
}));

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
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  vi.setSystemTime(new Date("2026-12-06T23:01:00Z"));
  mocks.readNotices.mockResolvedValue([]);
  vi.stubEnv("PUSH_COPY_AI_ENABLED", "false");
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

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
  mocks.db.mockResolvedValueOnce({});
  mocks.run.mockResolvedValueOnce("sent");
  await expect(runDailyNotificationEntry(liveManualEnv)).resolves.toEqual({ status: "sent" });
  expect(mocks.send).toHaveBeenCalledExactlyOnceWith("https://campus.syu.kr", "fixture-key");
  expect(mocks.store).toHaveBeenCalledExactlyOnceWith({}, expect.objectContaining({ koreaDate: "2026-12-07" }), "github-actions-manual");
  expect(mocks.run).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    koreaDate: "2026-12-07", targetDate: "2026-12-06", dedupeKey: "daily-summary:2026-12-07",
  }), expect.any(Object));
});

describe("legacy natural runs", () => {
  const dedupeKey = "daily-summary:2026-12-04";
  const legacyEnv = { GITHUB_EVENT_NAME: "schedule", DRY_RUN: "false" };
  const productionSchedule = { ...legacyEnv, GITHUB_ACTIONS: "true", GITHUB_REPOSITORY: "syu-kr/campus.syu.kr", GITHUB_REF: "refs/heads/main" };
  const readLock = vi.fn();
  const doc = vi.fn();
  const collection = vi.fn();
  const writeSummary = vi.fn();
  const createSummary = vi.fn();
  const fetch = vi.fn();

  beforeEach(() => {
    vi.setSystemTime(new Date("2026-12-04T20:27:28+09:00"));
    vi.stubEnv("API_URL", "https://fixture.invalid");
    vi.stubEnv("PUSH_API_KEY", "fixture-key");
    vi.stubGlobal("fetch", fetch);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    readLock.mockResolvedValue({ data: () => undefined });
    doc.mockReturnValue({ get: readLock });
    collection.mockReturnValue({ doc });
    writeSummary.mockImplementation(async callback => callback({
      get: async () => ({ exists: false }), create: createSummary,
    }));
    mocks.db.mockResolvedValue({ collection, runTransaction: writeSummary });
    fetch.mockImplementation(async () => Response.json({
      success: true, data: { tokensCount: 1, successCount: 1, failureCount: 0 },
    }));
  });

  it.each([
    ["2026-12-16T01:27:33", "too-early"],
    ["2026-12-04T07:59:59", "too-early"],
    ["2026-12-05T08:01:00", "weekend"],
    ["2026-12-06T20:27:28", "weekend"],
  ])("does not consume another date's slot when cron arrives at %s KST", async (time, status) => {
    vi.setSystemTime(new Date(`${time}+09:00`));
    await expect(runDailyNotificationEntry(productionSchedule)).resolves.toEqual({ status });
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("Daily push skipped"));
    expect(mocks.db).not.toHaveBeenCalled();
    expect(mocks.readNotices).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("allows the actual 08:00 slot after skipping a delayed overnight event", async () => {
    vi.setSystemTime(new Date("2026-12-04T01:27:33+09:00"));
    await runDailyNotificationEntry(productionSchedule);
    vi.setSystemTime(new Date("2026-12-04T08:00:00+09:00"));
    await runDailyNotificationEntry(productionSchedule);
    expect(fetch).toHaveBeenCalledOnce();
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ dedupeKey, legacyScheduledFor: "2026-12-04" });
  });

  it("stops a delayed first send if preparing the payload crosses Korean midnight", async () => {
    vi.setSystemTime(new Date("2026-12-04T23:59:58+09:00"));
    mocks.readNotices.mockImplementationOnce(async () => {
      vi.setSystemTime(new Date("2026-12-05T00:00:01+09:00"));
      return [];
    });
    await expect(runDailyNotificationEntry(productionSchedule)).rejects.toThrow("KST date changed");
    expect(fetch).not.toHaveBeenCalled();
    expect(writeSummary).not.toHaveBeenCalled();
  });

  it("checks the dated recovery deadline again after notice reads", async () => {
    vi.setSystemTime(new Date("2026-12-04T08:29:59+09:00"));
    mocks.readNotices.mockImplementationOnce(async () => {
      vi.setSystemTime(new Date("2026-12-04T08:30:00+09:00"));
      return [];
    });
    await expect(runDailyNotificationEntry({
      ...productionSchedule, GITHUB_EVENT_NAME: "workflow_dispatch", DAILY_PUSH_SLOT_DATE: "2026-12-04",
    })).rejects.toThrow("slot closed");
    expect(fetch).not.toHaveBeenCalled();
    expect(writeSummary).not.toHaveBeenCalled();
  });

  it.each(["2026-12-03", "2026-12-04", "invalid"])("rejects late or mismatched manual slot %s before sending", async (date) => {
    await expect(runDailyNotificationEntry({
      ...productionSchedule, GITHUB_EVENT_NAME: "workflow_dispatch", DAILY_PUSH_SLOT_DATE: date,
    })).rejects.toThrow("open weekday");
    expect(mocks.db).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("lets an operator recover a delayed run once in the selected open slot", async () => {
    vi.setSystemTime(new Date("2026-12-04T08:06:00+09:00"));
    const manual = { ...productionSchedule, GITHUB_EVENT_NAME: "workflow_dispatch", DAILY_PUSH_SLOT_DATE: "2026-12-04" };
    await runDailyNotificationEntry(manual);
    readLock.mockResolvedValue({ data: () => ({
      status: "sent", dedupe_key: dedupeKey, data: { tokensCount: 1, successCount: 1, failureCount: 0 },
    }) });
    await expect(runDailyNotificationEntry(productionSchedule)).resolves.toEqual({ status: "already-processed" });
    expect(fetch).toHaveBeenCalledOnce();
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ dedupeKey });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).not.toHaveProperty("legacyScheduledFor");
  });

  it.each([0, 23])("skips an already confirmed same-day handoff with %d recipients before reading notices", async (count) => {
    readLock.mockResolvedValue({ data: () => ({
      status: "sent", dedupe_key: dedupeKey, data: { tokensCount: count, successCount: count, failureCount: 0 },
    }) });
    await expect(runDailyNotificationEntry(legacyEnv)).resolves.toEqual({ status: "already-processed" });
    expect(collection).toHaveBeenCalledExactlyOnceWith("notification_send_locks");
    expect(doc).toHaveBeenCalledExactlyOnceWith(createHash("sha256").update(dedupeKey).digest("hex"));
    expect(readLock).toHaveBeenCalledOnce();
    expect(mocks.readNotices).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(writeSummary).not.toHaveBeenCalled();
  });

  it.each([["08:05:00", false], ["08:05:01", true], ["11:55:23", true]] as const)(
    "reports a late first delivery at %s without scheduling another push", async (time, late) => {
      vi.setSystemTime(new Date(`2026-12-04T${time}+09:00`));
      await runDailyNotificationEntry(productionSchedule);
      const warnings = vi.mocked(console.warn).mock.calls.filter(([line]) => String(line).includes("Daily push started late"));
      expect(warnings).toHaveLength(late ? 1 : 0);
      expect(fetch).toHaveBeenCalledOnce();
    },
  );

  it("preserves the first legacy send after 08:30 when the lock is absent", async () => {
    await expect(runDailyNotificationEntry(legacyEnv)).resolves.toMatchObject({ dryRun: false });
    expect(fetch).toHaveBeenCalledOnce();
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.dedupeKey).toBe(dedupeKey);
    expect(body).not.toHaveProperty("scheduledFor");
    expect(body).not.toHaveProperty("legacyScheduledFor");
    expect(createSummary).toHaveBeenCalledOnce();
  });

  it.each([
    { label: "production natural", override: {}, expected: "2026-12-04" },
    { label: "manual", override: { GITHUB_EVENT_NAME: "workflow_dispatch" }, expected: undefined },
    { label: "different ref", override: { GITHUB_REF: "refs/heads/preview" }, expected: undefined },
    { label: "different repository", override: { GITHUB_REPOSITORY: "another/campus.syu.kr" }, expected: undefined },
  ])("marks provenance only for the open $label run", async ({ override, expected }) => {
    vi.setSystemTime(new Date("2026-12-04T08:02:00+09:00"));
    await expect(runDailyNotificationEntry({ ...productionSchedule, ...override })).resolves.toMatchObject({ dryRun: false });
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.legacyScheduledFor).toBe(expected);
    expect(body).not.toHaveProperty("scheduledFor");
  });

  it.each([
    { status: "sending", dedupe_key: dedupeKey },
    { status: "failed", dedupe_key: dedupeKey },
    { status: "sent", dedupe_key: dedupeKey, data: { tokensCount: 2, successCount: 1, failureCount: 1 } },
    { status: "sent", dedupe_key: dedupeKey, data: { tokensCount: "1", successCount: "1", failureCount: 0 } },
    { status: "sent", dedupe_key: "daily-summary:2026-12-03", data: { tokensCount: 1, successCount: 1, failureCount: 0 } },
  ])("leaves an unconfirmed lock to the usual API conflict handling (%j)", async (lock) => {
    readLock.mockResolvedValue({ data: () => lock });
    fetch.mockImplementation(async () => Response.json({ error: "fixture conflict" }, { status: 409 }));
    await expect(runDailyNotificationEntry(legacyEnv)).rejects.toThrow(/409.*fixture conflict/);
    expect(fetch).toHaveBeenCalledOnce();
    expect(writeSummary).not.toHaveBeenCalled();
  });

  it("continues through the normal API when the lock cannot be read", async () => {
    readLock.mockRejectedValue(new Error("fixture transport unavailable"));
    await expect(runDailyNotificationEntry(legacyEnv)).resolves.toMatchObject({ dryRun: false });
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("does not wait indefinitely for the preflight read", async () => {
    readLock.mockReturnValue(new Promise(() => {}));
    const result = runDailyNotificationEntry(legacyEnv);
    await vi.advanceTimersByTimeAsync(2_999);
    expect(fetch).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toMatchObject({ dryRun: false });
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("does not claim provenance when preparation crosses the end of the slot", async () => {
    vi.setSystemTime(new Date("2026-12-04T08:29:59+09:00"));
    mocks.readNotices.mockImplementation(async () => {
      vi.setSystemTime(new Date("2026-12-04T08:30:00+09:00"));
      return [];
    });
    await expect(runDailyNotificationEntry(productionSchedule)).resolves.toMatchObject({ dryRun: false });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).not.toHaveProperty("legacyScheduledFor");
  });
});
