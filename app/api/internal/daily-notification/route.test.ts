import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({ verify: vi.fn(), inspect: vi.fn(), run: vi.fn(), sender: vi.fn(), db: vi.fn(), store: vi.fn(), now: vi.fn() }));
vi.mock("@/lib/server/scheduler-oidc", () => ({ verifySchedulerOidc: mocks.verify }));
vi.mock("@/lib/server/firestore", () => ({ getFirestore: mocks.db }));
vi.mock("@/lib/server/daily-push-store", () => ({ createDailyPushStore: mocks.store }));
vi.mock("@/lib/server/daily-push-scheduled", () => ({
  PRODUCTION_DAILY_PUSH_ORIGIN: "https://campus.syu.kr",
  createDailyPushSender: mocks.sender,
  dailyPushDefaults: { now: mocks.now },
  inspectDailyPushSources: mocks.inspect,
  runScheduledDailyPush: mocks.run,
}));

function trigger(headers: HeadersInit = {}, origin = "https://campus.syu.kr") {
  return new Request(`${origin}/api/internal/daily-notification`, {
    method: "POST",
    headers: { "x-cloudscheduler-jobname": "daily-test", "x-cloudscheduler-scheduletime": "2026-12-06T23:00:00Z", ...headers },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("DAILY_PUSH_SCHEDULER_MODE", "cloud");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("DAILY_PUSH_SCHEDULER_AUDIENCE", "https://campus.syu.kr/api/internal/daily-notification");
  vi.stubEnv("DAILY_PUSH_SCHEDULER_SUBJECT", "123456");
  vi.stubEnv("DAILY_PUSH_SCHEDULER_JOB", "daily-test");
  mocks.verify.mockResolvedValue(true);
  mocks.now.mockReturnValue(Date.parse("2026-12-06T23:01:00Z"));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("is dormant by default before authenticating or creating a store", async () => {
  vi.stubEnv("DAILY_PUSH_SCHEDULER_MODE", undefined);
  expect((await POST(trigger())).status).toBe(404);
  expect(mocks.verify).not.toHaveBeenCalled();
  expect(mocks.db).not.toHaveBeenCalled();
});

it("requires OIDC authorization, the named job, and the scheduled weekday minute", async () => {
  mocks.verify.mockResolvedValueOnce(false);
  expect((await POST(trigger())).status).toBe(401);
  expect((await POST(trigger({ "x-cloudscheduler-jobname": "wrong" }))).status).toBe(403);
  expect((await POST(trigger({ "x-cloudscheduler-scheduletime": "2026-12-06T23:01:00Z" }))).status).toBe(400);
  expect(mocks.db).not.toHaveBeenCalled();
  expect(mocks.sender).not.toHaveBeenCalled();
});

it("keeps live actions disabled outside production even with copied scheduler configuration", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  expect((await POST(trigger())).status).toBe(404);
  expect(mocks.verify).not.toHaveBeenCalled();
  expect(mocks.sender).not.toHaveBeenCalled();
});

it("requires the canonical production origin and audience for live actions", async () => {
  expect((await POST(trigger({}, "https://separate-project.invalid"))).status).toBe(404);
  vi.stubEnv("DAILY_PUSH_SCHEDULER_AUDIENCE", "https://separate-project.invalid/api/internal/daily-notification");
  expect((await POST(trigger())).status).toBe(503);
  expect(mocks.verify).not.toHaveBeenCalled();
  expect(mocks.sender).not.toHaveBeenCalled();
});

it("checks only source freshness in shadow mode", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("DAILY_PUSH_SCHEDULER_MODE", "shadow");
  vi.stubEnv("DAILY_PUSH_SCHEDULER_AUDIENCE", "https://preview.invalid/api/internal/daily-notification");
  mocks.inspect.mockResolvedValue({ dataVersion: "test-v1", stats: [] });
  const request = () => trigger({ "x-cloudscheduler-scheduletime": "2026-12-07T08:00:01.211611+09:00" }, "https://preview.invalid");
  for (let retry = 0; retry < 2; retry += 1) {
    expect(await (await POST(request())).json()).toEqual({ status: "shadow-ready", slotDate: "2026-12-07" });
  }
  expect(mocks.inspect).toHaveBeenCalledTimes(2);
  expect(mocks.inspect).toHaveBeenCalledWith(expect.objectContaining({
    dedupeKey: "daily-summary:2026-12-07",
    deadline: Date.parse("2026-12-07T08:30:00+09:00"),
  }), expect.anything());
  expect(mocks.db).not.toHaveBeenCalled();
  expect(mocks.sender).not.toHaveBeenCalled();
  mocks.inspect.mockResolvedValueOnce(undefined);
  expect((await POST(request())).status).toBe(503);
  mocks.inspect.mockRejectedValueOnce(new Error("Source lookup failed"));
  const failure = await POST(request());
  expect(failure.status).toBe(503);
  expect(await failure.json()).toEqual({ status: "processing-unavailable", slotDate: "2026-12-07" });
  mocks.now.mockReturnValue(Date.parse("2026-12-07T08:30:00+09:00"));
  expect(await (await POST(request())).json()).toEqual({ status: "expired", slotDate: "2026-12-07" });
  expect(mocks.inspect).toHaveBeenCalledTimes(4);
});

it("emits a structured, attributable shadow result without request credentials", async () => {
  vi.stubEnv("DAILY_PUSH_SCHEDULER_MODE", "shadow");
  vi.stubEnv("DAILY_PUSH_SHADOW_SOURCE_SHA", "a".repeat(40));
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  mocks.inspect.mockResolvedValue({ dataVersion: "test-v1", stats: [] });
  const response = await POST(trigger({
    "x-cloud-trace-context": `${"b".repeat(32)}/123;o=1`,
    authorization: "Bearer fixture",
  }));
  expect(response.status).toBe(200);
  expect(log).toHaveBeenCalledOnce();
  expect(JSON.parse(log.mock.calls[0][0])).toEqual({
    event: "isolated-notice-shadow", source: "a".repeat(40), job: "daily-test",
    status: "shadow-ready", slotDate: "2026-12-07", scheduleTime: "2026-12-06T23:00:00Z",
    receivedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/), traceId: "b".repeat(32),
  });
});

it.each([
  ["ready", () => ({ dataVersion: "test-v1", stats: [] })],
  ["unavailable", () => undefined],
  ["failed", () => { throw new Error("Source lookup failed"); }],
])("acknowledges an expired shadow slot when the lookup ends at the deadline (%s)", async (_label, lookup) => {
  vi.stubEnv("DAILY_PUSH_SCHEDULER_MODE", "shadow");
  mocks.now.mockReturnValue(Date.parse("2026-12-07T08:29:59+09:00"));
  mocks.inspect.mockImplementationOnce(async () => {
    mocks.now.mockReturnValue(Date.parse("2026-12-07T08:30:00+09:00"));
    return lookup();
  });

  const response = await POST(trigger());

  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ status: "expired", slotDate: "2026-12-07" });
  expect(mocks.inspect).toHaveBeenCalledOnce();
  expect(mocks.db).not.toHaveBeenCalled();
  expect(mocks.store).not.toHaveBeenCalled();
  expect(mocks.sender).not.toHaveBeenCalled();
  expect(mocks.run).not.toHaveBeenCalled();
});

it("acknowledges an expired slot without starting another date", async () => {
  mocks.now.mockReturnValue(Date.parse("2026-12-07T23:01:00Z"));
  expect(await (await POST(trigger())).json()).toEqual({ status: "expired", slotDate: "2026-12-07" });
  expect(mocks.run).not.toHaveBeenCalled();
  expect(mocks.db).not.toHaveBeenCalled();
});

it("returns a retryable status for a source outage and acknowledges ambiguous delivery", async () => {
  mocks.run.mockResolvedValueOnce("sources-unavailable").mockResolvedValueOnce("held");
  expect((await POST(trigger())).status).toBe(503);
  const response = await POST(trigger());
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "held", slotDate: "2026-12-07" });
});
