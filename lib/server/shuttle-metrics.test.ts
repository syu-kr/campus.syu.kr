import { afterEach, expect, it, vi } from "vitest";
import { flushShuttleMetrics, measureShuttlePhase, recordShuttleFrame, recordShuttleMetric, ShuttleTransportTimeout } from "./shuttle-metrics";

afterEach(() => { flushShuttleMetrics(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });
it("logs numeric totals and excludes identifiers and unknown fields", () => {
  vi.stubEnv("FIRESTORE_USAGE_LOGS", "1");
  const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
  recordShuttleMetric("content.list", { reads: 12, documents: 12 });
  recordShuttleMetric("content.list", { reads: 5, documents: 5 });
  recordShuttleMetric("private-vehicle-123", { reads: 100 });
  recordShuttleMetric("shuttle.read", { reads: NaN, vehicleId: "private" } as never);
  flushShuttleMetrics();
  const output = String(log.mock.calls[0][1]);
  expect(JSON.parse(output)["content.list"]).toEqual({ reads: 17, documents: 17 });
  expect(output).not.toMatch(/private|vehicleId/);
});

it("logs slow successful server work with its phase and elapsed time", async () => {
  vi.stubEnv("SHUTTLE_PHASE_LOGS", undefined);
  vi.stubEnv("VERCEL_REGION", "icn1");
  const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
  const clock = vi.spyOn(performance, "now");
  clock.mockReturnValueOnce(0).mockReturnValueOnce(749);
  await expect(measureShuttlePhase("schedule-before-fetch", () => ({ activeRevision: 10 })))
    .resolves.toEqual({ activeRevision: 10 });
  expect(log).not.toHaveBeenCalled();
  clock.mockReturnValueOnce(0).mockReturnValueOnce(750);
  await expect(measureShuttlePhase("save", async () => "ready")).resolves.toBe("ready");
  expect(log).toHaveBeenCalledWith("[shuttle-phase]", JSON.stringify({
    phase: "save", outcome: "ok", durationMs: 750, region: "icn1",
  }));
});

it("records only bounded timeout details in the phase log", async () => {
  vi.stubEnv("VERCEL_REGION", "private-request-identifier");
  const log = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(performance, "now").mockReturnValueOnce(0).mockReturnValueOnce(3500);
  const timeout = new ShuttleTransportTimeout("headers");
  await expect(measureShuttlePhase("positions", () => { throw timeout; })).rejects.toBe(timeout);
  expect(log).toHaveBeenCalledWith("[shuttle-phase]", JSON.stringify({
    phase: "positions", outcome: "timeout", waitStage: "headers", durationMs: 3500, region: "unknown",
  }));
});

it("samples unchanged collection counts and logs transitions without private fields", () => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(100_000);
  const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
  recordShuttleFrame("parse", "empty", { raw: 0, active: 0, privateVehicle: 2 }, "legacy");
  recordShuttleFrame("parse", "empty", { active: 0, raw: 0 }, "legacy");
  recordShuttleFrame("parse", "private-id", { raw: 1 }, "legacy");
  expect(log).toHaveBeenCalledOnce();
  expect(log.mock.calls[0]).toEqual(["[shuttle-collection]", JSON.stringify({
    stage: "parse", mode: "legacy", outcome: "empty", counts: { active: 0, raw: 0 },
  })]);
  recordShuttleFrame("parse", "ready", { raw: 1, active: 1, malformed: -2 }, "legacy");
  expect(log).toHaveBeenCalledTimes(2);
  clock.mockReturnValue(159_999);
  recordShuttleFrame("parse", "ready", { raw: 1, active: 1 }, "legacy");
  expect(log).toHaveBeenCalledTimes(2);
  clock.mockReturnValue(160_000);
  recordShuttleFrame("parse", "ready", { raw: 1, active: 1 }, "legacy");
  recordShuttleFrame("parse", "too-many-rows", { raw: 2_000 }, "legacy");
  expect(log).toHaveBeenCalledTimes(4);
  expect(JSON.parse(String(log.mock.calls[3][1])).counts).toEqual({ raw: 101 });
});
