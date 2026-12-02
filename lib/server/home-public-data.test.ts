// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import bundledBuses from "@/public/data/shuttle-bus-schedule.json";
import bundledCalendar from "@/public/data/shuttle-special-periods.json";
import type { ActivePublicData } from "./public-data-storage";
import { shuttleContentVersion } from "./shuttle-snapshot-version";

const mocks = vi.hoisted(() => ({ enabled: vi.fn(), active: vi.fn(), announcements: vi.fn(), schedules: vi.fn(), holidays: vi.fn(), cafeteria: vi.fn(), files: vi.fn(), cache: new Map<string, { value: string; expiresAt: number }>() }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: (...args: unknown[]) => Promise<unknown>, keys: string[], options: { revalidate: number | false }) => async (...args: unknown[]) => {
  const key = JSON.stringify([keys, args]);
  const cached = mocks.cache.get(key);
  const write = (result: unknown) => { const value = JSON.stringify(result); mocks.cache.set(key, { value, expiresAt: options.revalidate === false ? Infinity : Date.now() + options.revalidate * 1000 }); return JSON.parse(value); };
  if (cached) {
    if (cached.expiresAt <= Date.now()) void fn(...args).then(write).catch(() => {});
    return JSON.parse(cached.value);
  }
  return write(await fn(...args));
} }));
vi.mock("./public-data-storage", () => ({ publicDataFirebaseEnabled: mocks.enabled, publicDataBucketName: () => "test-bucket", firebasePublicDataStore: () => ({ readActive: mocks.active }), getActivePublicData: mocks.active, readFirebasePublicData: mocks.files }));
vi.mock("./announcements", () => ({ getAnnouncementSummaryWithSources: mocks.announcements }));
vi.mock("./home-data", () => ({ getHomeAcademicSchedules: mocks.schedules, getHomePublicHolidays: mocks.holidays, getHomeCafeteriaSnapshot: mocks.cafeteria }));
const healthAt = "1970-01-01T00:00:00.000Z";
const holidayHash = "c".repeat(64);
const active = { revision: 1, manifest: { version: "v1", files: {
  "shuttle-bus-schedule.json": { sha256: "a".repeat(64) },
  "shuttle-special-periods.json": { sha256: "b".repeat(64) },
  "public-holidays.json": { sha256: holidayHash },
}, sourceHealth: { "public-holidays.json": { status: "fresh", lastSuccessAt: healthAt } } } } as ActivePublicData;
const publishedFiles = {
  "shuttle-bus-schedule.json": [{ ...bundledBuses[0], id: "published-route" }],
  "shuttle-special-periods.json": { ...bundledCalendar, semesterPeriods: [{ ...bundledCalendar.semesterPeriods[0], id: "published-period" }] },
};
const holidays = { schemaVersion: 1, sourceUrl: "", lastSuccessAt: healthAt, years: [1970], holidays: [], stale: false };
const readPublishedFile = async (file: keyof typeof publishedFiles) => ({ data: publishedFiles[file] });
beforeEach(() => {
  vi.resetModules(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(0); mocks.cache.clear();
  vi.spyOn(console, "info").mockImplementation(() => {});
  mocks.enabled.mockReset().mockReturnValue(true); mocks.active.mockReset().mockResolvedValue(active);
  mocks.announcements.mockReset().mockImplementation(async (_limit, snapshot) => ({
    items: [{ id: snapshot?.manifest.version ?? "fallback" }],
    sources: [{ category: "academic", status: snapshot ? "unknown" : "bundled" }],
  }));
  mocks.schedules.mockReset().mockResolvedValue([]); mocks.holidays.mockReset().mockResolvedValue(holidays);
  mocks.cafeteria.mockReset().mockResolvedValue({ menus: [], checkedAt: null, stale: false });
  mocks.files.mockReset().mockImplementation(readPublishedFile);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it("shares the manifest and complete home snapshot across process/module instances", async () => {
  let reader = await import("./home-public-data");
  const first = await reader.getHomePublicData();
  vi.resetModules(); reader = await import("./home-public-data");
  expect(await reader.getHomePublicData()).toEqual(first);
  expect(mocks.active).toHaveBeenCalledTimes(1);
  expect(mocks.announcements).toHaveBeenCalledExactlyOnceWith(12, active);
  expect(first.initialAnnouncementSources).toEqual([{ category: "academic", status: "unknown" }]);
  for (const fn of [mocks.schedules, mocks.cafeteria]) expect(fn).toHaveBeenCalledExactlyOnceWith(active);
  expect(mocks.holidays.mock.calls).toEqual([[active], [active]]);
  expect(mocks.files.mock.calls).toEqual(Object.keys(publishedFiles).map(file => [file, active]));
  const scheduleVersion = shuttleContentVersion(active);
  expect(first.initialOverviewData.shuttleSchedule).toMatchObject({
    source: "firebase-storage", activeRevision: active.revision, scheduleVersion,
    version: `${scheduleVersion}:${holidayHash}:fresh:${healthAt}`, holidays,
    buses: [{ id: "published-route" }], specialPeriods: { semesterPeriods: [{ id: "published-period" }] },
  });
});

it.each(Object.keys(publishedFiles) as (keyof typeof publishedFiles)[])("uses both bundled shuttle files when only %s is corrupt", async (corruptFile) => {
  mocks.files.mockImplementation(async (file: keyof typeof publishedFiles) => {
    if (file === corruptFile) throw new Error("Public data digest mismatch");
    return readPublishedFile(file);
  });
  const reader = await import("./home-public-data");
  const result = await reader.getHomePublicData();
  expect(result).toMatchObject({ initialAnnouncements: [{ id: "fallback" }], initialPublicHolidays: holidays, initialOverviewData: {
    cafeteria: { menus: [], stale: false }, shuttleSchedule: { source: "bundled-fallback", version: "bundled", holidays: { ...holidays, stale: true } },
  } });
  const { buses, specialPeriods } = result.initialOverviewData.shuttleSchedule;
  expect(buses.map(bus => bus.id)).toEqual(bundledBuses.map(bus => bus.id));
  expect(specialPeriods.semesterPeriods).toEqual(bundledCalendar.semesterPeriods);
  expect(mocks.cache.size).toBe(1);

  mocks.files.mockImplementation(readPublishedFile);
  expect((await reader.getHomePublicData()).initialOverviewData.shuttleSchedule.source).toBe("firebase-storage");
  expect(mocks.cache.size).toBe(2);
});

it("serves valid cached data while a fifteen-second revalidation is pending", async () => {
  const reader = await import("./home-public-data");
  expect((await reader.getHomePublicData()).initialAnnouncements[0].id).toBe("v1");
  const next = { ...active, revision: 2, manifest: { ...active.manifest, version: "v2" } };
  let release!: (value: ActivePublicData) => void;
  mocks.active.mockReturnValueOnce(new Promise(resolve => { release = resolve; })); vi.setSystemTime(15_001);
  const trace = await import("./home-performance");
  expect((await trace.traceHomeData("home", reader.getHomePublicData)).initialAnnouncements[0].id).toBe("v1");
  expect(mocks.active).toHaveBeenCalledTimes(2);
  const record = vi.mocked(console.info).mock.calls.map(call => JSON.parse(call[1])).find(value => value.scope === "home");
  expect(record.steps).toContainEqual(expect.objectContaining({ step: "manifest-cache", cache: "hit" }));
  release(next);
  await vi.waitFor(() => expect([...mocks.cache.values()].some(entry => entry.value.includes('"version":"v2"'))).toBe(true));
  expect((await reader.getHomePublicData()).initialAnnouncements[0].id).toBe("v2");
});

it("waits for fresh data at the hard thirty-second limit across new instances", async () => {
  const reader = await import("./home-public-data"); await reader.getHomePublicData();
  vi.setSystemTime(30_000);
  let release!: (value: ActivePublicData) => void;
  mocks.active.mockReturnValueOnce(new Promise(resolve => { release = resolve; }));
  vi.resetModules();
  let settled = false;
  const pending = (await import("./home-public-data")).getHomePublicData().then(value => { settled = true; return value; });
  await new Promise(resolve => setImmediate(resolve)); expect(settled).toBe(false);
  release({ ...active, revision: 2, manifest: { ...active.manifest, version: "v2" } });
  expect((await pending).initialAnnouncements[0].id).toBe("v2");
  expect(mocks.active).toHaveBeenCalledTimes(2);
});

it("does not extend freshness after a failed refresh, and never shares its recovery data", async () => {
  const reader = await import("./home-public-data"); await reader.getHomePublicData();
  vi.setSystemTime(15_001); mocks.active.mockRejectedValue(new Error("offline"));
  expect((await reader.getHomePublicData()).initialAnnouncements[0].id).toBe("v1");
  await new Promise(resolve => setImmediate(resolve));
  vi.setSystemTime(30_000);
  expect((await reader.getHomePublicData()).initialAnnouncements[0].id).toBe("fallback");
  expect([...mocks.cache.values()].some(entry => entry.value.includes("fallback"))).toBe(false);
  mocks.active.mockResolvedValue({ ...active, revision: 2, manifest: { ...active.manifest, version: "v2" } });
  expect((await reader.getHomePublicData()).initialAnnouncements[0].id).toBe("v2");
});

it("reuses the immutable home result after confirming the same active snapshot again", async () => {
  const reader = await import("./home-public-data"); await reader.getHomePublicData();
  vi.setSystemTime(15_001); await reader.getHomePublicData();
  await new Promise(resolve => setImmediate(resolve)); await reader.getHomePublicData();
  expect(mocks.active).toHaveBeenCalledTimes(2);
  expect(mocks.announcements).toHaveBeenCalledTimes(1);
  expect(mocks.cafeteria).toHaveBeenCalledTimes(1);
});

it("does not trust a confirmation timestamp in the future", async () => {
  const reader = await import("./home-public-data"); await reader.getHomePublicData();
  vi.setSystemTime(-1); mocks.active.mockResolvedValue({ ...active, revision: 2, manifest: { ...active.manifest, version: "v2" } });
  expect((await reader.getHomePublicData()).initialAnnouncements[0].id).toBe("v2");
  expect(mocks.active).toHaveBeenCalledTimes(2);
});

it("changes cached content on deletion, source health updates and rollback revisions", async () => {
  const reader = await import("./home-public-data"); await reader.getHomePublicData();
  vi.setSystemTime(30_000); mocks.active.mockResolvedValue({ revision: 2, manifest: { ...active.manifest, version: "v2" } });
  mocks.announcements.mockResolvedValue({ items: [], sources: [] }); mocks.holidays.mockResolvedValue({ holidays: [], stale: true });
  expect(await reader.getHomePublicData()).toMatchObject({ initialAnnouncements: [], initialPublicHolidays: { stale: true } });
  vi.setSystemTime(60_000); mocks.active.mockResolvedValue({ ...active, revision: 3 });
  mocks.announcements.mockResolvedValue({ items: [{ id: "v1" }], sources: [] });
  expect((await reader.getHomePublicData()).initialAnnouncements[0].id).toBe("v1");
});

it("does not persist fallback data after either a manifest or snapshot failure", async () => {
  const reader = await import("./home-public-data");
  mocks.active.mockRejectedValueOnce(new Error("offline"));
  expect((await reader.getHomePublicData()).initialAnnouncements[0].id).toBe("fallback");
  expect(mocks.cache.size).toBe(0);
  mocks.cafeteria.mockImplementation(async snapshot => { if (snapshot) throw new Error("menu unavailable"); return { menus: [], stale: true }; });
  expect(await reader.getHomePublicData()).toMatchObject({ initialOverviewData: { cafeteria: { stale: true } } });
  expect(mocks.cache.size).toBe(1);
  mocks.cafeteria.mockResolvedValue({ menus: [], stale: false });
  expect((await reader.getHomePublicData()).initialAnnouncements[0].id).toBe("v1");
  expect(mocks.cache.size).toBe(2);
});

it("preserves the Pages path and optional cafeteria failure without shared cache writes", async () => {
  mocks.enabled.mockReturnValue(false); mocks.cafeteria.mockRejectedValue(new Error("unavailable"));
  const result = await (await import("./home-public-data")).getHomePublicData();
  expect(result.initialOverviewData.cafeteria).toBeUndefined();
  expect(mocks.active).not.toHaveBeenCalled(); expect(mocks.cache.size).toBe(0);
});

it("reports actual cache callback execution as miss or hit in request-scoped telemetry", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  let reader = await import("./home-public-data"); let trace = await import("./home-performance");
  await trace.traceHomeData("home", reader.getHomePublicData);
  const first = log.mock.calls.map(call => JSON.parse(call[1])).find(record => record.scope === "home");
  expect(first.steps).toContainEqual(expect.objectContaining({ step: "manifest-cache", cache: "miss" }));
  expect(first.steps).toContainEqual(expect.objectContaining({ step: "home-snapshot-cache", cache: "miss" }));
  vi.resetModules(); reader = await import("./home-public-data"); trace = await import("./home-performance");
  await trace.traceHomeData("home", reader.getHomePublicData);
  const second = log.mock.calls.map(call => JSON.parse(call[1])).filter(record => record.scope === "home").at(-1);
  expect(second.steps).toContainEqual(expect.objectContaining({ step: "manifest-cache", cache: "hit" }));
  expect(second.steps).toContainEqual(expect.objectContaining({ step: "home-snapshot-cache", cache: "hit" }));
  expect(second.steps.some((step: { step: string }) => step.step === "home-snapshot-build" || step.step.startsWith("manifest-source"))).toBe(false);
});
