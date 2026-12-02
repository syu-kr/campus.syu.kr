// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PublicTransitStopId, PublicTransitStopStatuses } from "@/types/transit";
const fetchArrivals = vi.hoisted(() => vi.fn());
vi.mock("@/lib/public-transit", () => ({ fetchPublicTransitArrivals: fetchArrivals }));
const t = Date.parse("2026-11-02T10:00:00Z");
function payload(count:number,partial=false) {
  return {data:[{stop:{id:"jungmun-up"},lastUpdated:new Date(),arrivals:Array.from({length:count},(_,i)=>({routeId:String(i),routeName:String(i),arrivalMsg1:"5분",predictTime1:5}))}],stale:false,sourceStatus:partial?"partial":"fresh",failures:[]};
}
beforeEach(()=>{vi.resetModules();vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(t);fetchArrivals.mockReset();});
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();});
it("replaces a bus that disappeared after a healthy refresh without retaining stale arrivals",async()=>{
  const {GET}=await import("./route");
  fetchArrivals.mockResolvedValueOnce(payload(2)).mockResolvedValueOnce(payload(1));
  await GET();vi.setSystemTime(t+11000);
  const result=await(await GET()).json();
  expect(result).toMatchObject({stale:false,sourceStatus:"fresh",timestamp:new Date().toISOString()});
  expect(result.data[0].arrivals).toHaveLength(1);
});
it("keeps fresh partial results distinct from the cached fallback used on a full failure",async()=>{
  const {GET}=await import("./route");
  fetchArrivals.mockResolvedValueOnce(payload(1,true)).mockRejectedValue(new Error("offline"));
  const fresh=await(await GET()).json();
  expect(fresh).toMatchObject({stale:false,sourceStatus:"partial"});
  vi.spyOn(console,"error").mockImplementation(()=>undefined);
  vi.setSystemTime(t+11000);
  expect(await(await GET()).json()).toMatchObject({stale:true,sourceStatus:"stale",timestamp:fresh.timestamp});
  vi.setSystemTime(t+121000);expect((await GET()).status).toBe(502);
});

function stop(id: PublicTransitStopId, ...routes: string[]) {
  return {
    stop: { id },
    lastUpdated: new Date(),
    arrivals: routes.map((routeId) => ({ routeId, routeName: routeId, arrivalMsg1: "5분", predictTime1: 5 })),
  };
}

it("reuses earlier data only for the unavailable stop and expires it on the original deadline", async () => {
  const { GET } = await import("./route");
  const [failedId, emptyId, partialId] = ["jungmun-up", "humun-up", "humun-down"] as const;
  const healthy = { status: "fresh" } as const;
  const degraded: PublicTransitStopStatuses = {
    [failedId]: { status: "error", providers: { seoul: "error", gyeonggi: "error" } },
    [emptyId]: healthy,
    [partialId]: { status: "partial", providers: { seoul: "fresh", gyeonggi: "error" } },
  };
  fetchArrivals.mockResolvedValueOnce({
    data: [stop(failedId, "retained"), stop(emptyId, "discarded"), stop(partialId, "old-partial")],
    stale: false, sourceStatus: "fresh",
    stopStatuses: { [failedId]: healthy, [emptyId]: healthy, [partialId]: healthy },
  }).mockResolvedValue({
    data: [stop(failedId), stop(emptyId), stop(partialId, "current-partial")],
    stale: false, sourceStatus: "partial", stopStatuses: degraded,
  });

  await GET();
  vi.setSystemTime(t + 115_000);
  const previous = await GET();
  const result = await previous.json();
  expect(previous.headers.get("Cache-Control")).toBe("no-store");
  expect(result).toMatchObject({
    sourceStatus: "stale", timestamp: new Date(t).toISOString(),
    stopStatuses: {
      [failedId]: { ...degraded[failedId], status: "stale", timestamp: new Date(t).toISOString() },
      [emptyId]: { status: "fresh", timestamp: new Date().toISOString() },
      [partialId]: { status: "partial", timestamp: new Date().toISOString() },
    },
  });
  expect(result.data.map((entry: ReturnType<typeof stop>) => entry.arrivals.map(({ routeId }) => routeId)))
    .toEqual([["retained"], [], ["current-partial"]]);
  expect(await (await GET()).json()).toEqual(result);
  expect(fetchArrivals).toHaveBeenCalledTimes(2);

  vi.setSystemTime(t + 120_000);
  const next = await (await GET()).json();
  expect(next.stopStatuses[failedId]).toEqual(degraded[failedId]);
  expect(next.data[0].arrivals).toEqual([]);
  expect(next.sourceStatus).toBe("partial");
});

it("keeps provider status codes on a total outage and recovers without caching the error", async () => {
  const { GET } = await import("./route");
  const id = "jungmun-up";
  const stopStatuses = { [id]: { status: "error", providers: { seoul: "error", gyeonggi: "error" } } };
  fetchArrivals.mockResolvedValueOnce({
    data: [stop(id)], stale: false, sourceStatus: "error", stopStatuses,
  }).mockResolvedValueOnce({
    data: [stop(id, "restored")], stale: false, sourceStatus: "fresh",
    stopStatuses: { [id]: { status: "fresh" } },
  });

  const response = await GET();
  expect(response.status).toBe(502);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toMatchObject({ success: false, data: [], stopStatuses });
  expect((await GET()).status).toBe(200);
  expect(fetchArrivals).toHaveBeenCalledTimes(2);
});
