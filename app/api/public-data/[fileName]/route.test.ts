import { afterEach, beforeEach, expect, it, vi } from "vitest";
import bundledCalendar from "@/public/data/shuttle-special-periods.json";
import bundledBuses from "@/public/data/shuttle-bus-schedule.json";
const read = vi.hoisted(() => vi.fn());
vi.mock("@/lib/server/public-data", () => ({ readPublicDataBundle: read }));
import { GET } from "./route";
beforeEach(() => { read.mockReset().mockResolvedValue({ data: { "phone-numbers.json": [{ department: "Office", phone: "123" }] }, source: "firebase-storage", version: "test-version" }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });
const params = (fileName: string) => ({ params: Promise.resolve({ fileName }) });
it("rejects unknown or private paths before reading storage", async () => {
  for (const file of ["../private.json", "secrets.json", "manifest.json"]) expect((await GET(new Request("https://campus.syu.kr/api/public-data/x"), params(file))).status).toBe(404);
  expect(read).not.toHaveBeenCalled();
});
it("preserves JSON values and conditionally returns the same public ETag", async () => {
  const request = new Request("https://campus.syu.kr/api/public-data/phone-numbers.json");
  const response = await GET(request, params("phone-numbers.json"));
  expect(response.headers.get("x-public-data-version")).toBe("test-version");
  expect(await response.json()).toEqual([{ department: "Office", phone: "123" }]);
  const cached = await GET(new Request(request, { headers: { "If-None-Match": response.headers.get("etag")! } }), params("phone-numbers.json"));
  expect(cached.status).toBe(304); expect(await cached.text()).toBe("");
});
it("uses a user-facing failure without exposing provider diagnostics", async () => {
  read.mockRejectedValue(new Error("private provider diagnostic"));
  const response = await GET(new Request("https://campus.syu.kr/api/public-data/phone-numbers.json"), params("phone-numbers.json"));
  expect(response.status).toBe(503); expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.text()).not.toContain("private provider diagnostic");
});

it.each([
  { file: "student-restaurant-1.json", backend: "firebase", source: "bundled-fallback", cache: "private, no-store" },
  { file: "student-restaurant-1.json", backend: "firebase", source: "firebase-storage", cache: "public, max-age=60, stale-while-revalidate=300" },
  { file: "student-restaurant-1.json", backend: "pages", source: "bundled-fallback", cache: "public, max-age=60, stale-while-revalidate=300" },
  { file: "phone-numbers.json", backend: "firebase", source: "bundled-fallback", cache: "public, max-age=60, stale-while-revalidate=300" },
])("limits no-store to the Firebase Manna fallback for $file ($backend, $source)", async ({ file, backend, source, cache }) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-26T09:00:00+09:00"));
  vi.stubEnv("PUBLIC_DATA_BACKEND", backend);
  const data = file === "student-restaurant-1.json"
    ? { updatedAt: "2026-10-26T00:00:00Z", weekStart: "2026-10-26", days: [{ date: "2026-10-26", breakfast: [], lunch: ["Lunch"], dinner: null }] }
    : [{ department: "Office", phone: "123" }];
  read.mockResolvedValue({ data: { [file]: data }, source, version: "test-version" });
  const request = new Request("https://campus.syu.kr/api/public-data/" + file);
  const response = await GET(request, params(file));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe(cache);
  expect(response.headers.get("x-public-data-source")).toBe(source);
  expect(await response.json()).toEqual(data);

  const revalidated = await GET(new Request(request, { headers: { "If-None-Match": response.headers.get("etag")! } }), params(file));
  expect(revalidated.status).toBe(304);
  expect(revalidated.headers.get("cache-control")).toBe(cache);
});

it("revalidates an expired Manna week even on 304 and restores normal caching after recovery", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.stubEnv("PUBLIC_DATA_BACKEND", "firebase");
  const file = "student-restaurant-1.json";
  const request = new Request("https://campus.syu.kr/api/public-data/" + file);
  function publish(date: string) {
    const data = { weekStart: date, updatedAt: date + "T00:00:00Z", days: [{ date, breakfast: [], lunch: ["Lunch"], dinner: null }] };
    read.mockResolvedValue({ data: { [file]: data }, source: "firebase-storage", version: date });
  }
  publish("2026-12-07");
  vi.setSystemTime(new Date("2026-12-13T12:00:00+09:00"));
  const first = await GET(request, params(file));
  const normalCache = "public, max-age=60, stale-while-revalidate=300";
  expect(first.headers.get("cache-control")).toBe(normalCache);
  vi.setSystemTime(new Date("2026-12-14T00:00:00+09:00"));
  const conditional = new Request(request, { headers: { "If-None-Match": first.headers.get("etag")! } });
  const stale = await GET(conditional, params(file));
  expect(stale.status).toBe(304);
  expect(stale.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=30, must-revalidate");
  publish("2026-12-14");
  const fresh = await GET(conditional, params(file));
  expect(fresh.status).toBe(200);
  expect(fresh.headers.get("cache-control")).toBe(normalCache);
});

it("projects the same four legacy arrays at KST midnight and changes the ETag without changing the snapshot", async () => {
  const file = "shuttle-bus-schedule.json";
  const calendar = "shuttle-special-periods.json";
  const buses = bundledBuses.map(bus => bus.id === "shuttle-0" ? {
    ...bus, regularProfiles: bus.regularProfiles?.map(profile => profile.origin === "hwarangdae" && profile.dayGroup === "mondayToThursday"
      ? { ...profile, times: ["08:31", "16:31"] } : profile),
  } : bus.id === "shuttle-1" ? {
    ...bus, regularProfiles: [{ id: "next-friday", routeId: bus.id, origin: "campus", season: "vacation",
      dayGroup: "friday", startDate: "2026-12-18", endDate: "2027-01-12", times: ["09:00"] }],
  } : bus);
  read.mockResolvedValue({ data: { [file]: buses, [calendar]: bundledCalendar }, source: "firebase-storage", version: "fixed-snapshot" });
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-12-14T23:59:59.900+09:00"));
    const previous = await GET(new Request("https://campus.syu.kr/data/" + file), params(file));
    const previousBuses = await previous.json();
    expect(previous.headers.get("cache-control")).toContain("s-maxage=0");
    expect(previousBuses[0].schedules.mondayToThursdayVacation).not.toContain("16:31");

    vi.setSystemTime(new Date("2026-12-15T00:00:00+09:00"));
    const updated = await GET(new Request("https://campus.syu.kr/api/public-data/" + file, { headers: { "if-none-match": previous.headers.get("etag")! } }), params(file));
    const updatedBuses = await updated.json();
    expect(updated.status).toBe(200);
    expect(updated.headers.get("etag")).not.toBe(previous.headers.get("etag"));
    expect(updated.headers.get("x-public-data-version")).toBe("fixed-snapshot");
    expect(updatedBuses[0].schedules.mondayToThursdayVacation).toContain("16:31");
    expect(updatedBuses[0].schedules.mondayToThursdayVacation).not.toContain("17:10");
    expect(updatedBuses[0]).not.toHaveProperty("regularProfiles");
    expect(Object.keys(updatedBuses[0].schedules).sort()).toEqual(["friday", "fridayVacation", "mondayToThursday", "mondayToThursdayVacation"]);
    expect(read).toHaveBeenCalledWith([file, calendar]);

    const legacy = await GET(new Request("https://campus.syu.kr/data/" + file), params(file));
    expect(await legacy.json()).toEqual(updatedBuses);
    expect(updatedBuses[1].schedules.fridayVacation).toEqual([]);

    vi.setSystemTime(new Date("2026-12-18T00:00:00+09:00"));
    const friday = await GET(new Request("https://campus.syu.kr/data/" + file, { headers: { "if-none-match": updated.headers.get("etag")! } }), params(file));
    expect(friday.status).toBe(200);
    expect((await friday.json())[1].schedules.fridayVacation).toEqual(["09:00"]);
  } finally { vi.useRealTimers(); }
});
