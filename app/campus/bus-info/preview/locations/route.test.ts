// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { shuttleCalendarForBuses, withOfficialShuttleOrigins } from "@/lib/shuttle-regular";
import type { ShuttleBusSchedule, ShuttleSpecialPeriods } from "@/types";
import canonicalBuses from "@/public/data/shuttle-bus-schedule.json";
import periods from "@/public/data/shuttle-special-periods.json";
import { AdminAuthError } from "@/lib/server/admin-auth";
const buses = canonicalBuses as ShuttleBusSchedule[];

let GET: typeof import("./route").GET, POST: typeof import("./route").POST;
const m = vi.hoisted(()=>({active:vi.fn(),auth:vi.fn(), receiver:vi.fn(), buses:vi.fn(), calendar:vi.fn(), holidays:vi.fn(), save:vi.fn(),source:"firebase-storage"}));
vi.mock("@/lib/server/admin-auth",async original=>({...await original<typeof import("@/lib/server/admin-auth")>(),requireAdmin:m.auth}));
vi.mock("@/lib/server/shuttle-receiver",()=>({getShuttleReceiverLocations:m.receiver}));
vi.mock("@/lib/server/shuttle-pilot-store",()=>({savePilotSample:m.save}));
vi.mock("@/lib/server/public-data-storage",()=>({firebasePublicDataStore:()=>({readActive:m.active})}));
vi.mock("@/lib/server/shuttle-service-data",()=>({loadShuttleServiceData:async(_preview?:boolean,active?:{revision:number})=>({
  buses:m.buses(),specialPeriods:await m.calendar(),holidays:await m.holidays(),source:m.source,activeRevision:active?.revision??1,version:"test",nowISO:new Date().toISOString(),
})}));
const req = new Request("https://example.invalid/campus/bus-info/preview/locations",{method:"POST"});
const date = (day:string,time="12:00")=>new Date(`${day}T${time}:00+09:00`);
const weekday = date("2026-11-03");
const payload = () => ({success:true,stale:false,sourceStatus:"fresh",timestamp:new Date().toISOString(),data:[
  {id:"test-vehicle",name:"test-name",routeid:2,status:1,lat:37.62,lon:127.08}]});
const holiday = () => ({schemaVersion:1,sourceUrl:"",years:[2026],holidays:[],lastSuccessAt:new Date().toISOString()});
beforeEach(async()=>{
  vi.resetModules();({GET,POST}=await import("./route"));
  m.source="firebase-storage";m.active.mockResolvedValue({revision:1});
  vi.useFakeTimers({toFake:["Date"]}); vi.setSystemTime(weekday);
  vi.stubEnv("VERCEL_ENV","production"); vi.stubEnv("RATE_LIMIT_SECRET","test-value-not-a-secret");
  m.auth.mockResolvedValue({uid:"admin"}); m.buses.mockReturnValue(buses); m.calendar.mockResolvedValue(periods as ShuttleSpecialPeriods);
  m.holidays.mockImplementation(holiday); m.receiver.mockImplementation(()=>Response.json(payload()));
  m.save.mockImplementation(async(_rows,_receipt,writeBlock)=>writeBlock()??"saved");
});

it.each(["imported-snapshot","bundled-fallback","unavailable"])("keeps reference-only %s timetables from receiving or storing vehicle observations",async source=>{
  m.source=source;
  expect((await(await GET()).json()).collection).toBe("closed");
  expect(m.receiver).not.toHaveBeenCalled();
  expect(m.save).not.toHaveBeenCalled();
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();vi.resetAllMocks();});
it.each([["2026-10-31","00:00"],["2026-11-01","23:59"]])("does not access even the calendar, receiver or store on KST weekend %s %s",async(day,time)=>{
  vi.setSystemTime(date(day,time));
  expect((await (await GET()).json()).collection).toBe("closed");
  expect((await (await POST(req)).json()).collection).toBe("closed");
  for(const fn of [m.auth,m.calendar,m.receiver,m.save]) expect(fn).not.toHaveBeenCalled();
});
it.each(["holiday","uncertain","explicitClosure","outside","gap","weekendException"])("fails closed for %s",async mode=>{
  if(mode==="holiday") m.holidays.mockReturnValue({...holiday(),holidays:[{date:"2026-11-03",names:["test"]}]});
  if(mode==="uncertain") m.holidays.mockReturnValue({...holiday(),stale:true});
  if(mode==="explicitClosure") m.calendar.mockResolvedValue({...periods,closedDates:[{date:"2026-11-03"}]});
  if(mode==="outside") vi.setSystemTime(date("2026-11-03","06:30"));
  if(mode==="gap") vi.setSystemTime(date("2026-11-03","23:50"));
  if(mode==="weekendException"){vi.setSystemTime(date("2026-10-31"));m.calendar.mockResolvedValue({...periods,serviceExceptions:[{date:"2026-10-31",routeId:"shuttle-1",times:["12:00"]}]});}
  expect((await (await POST(req)).json()).collection).toBe("closed");
  expect(m.receiver).not.toHaveBeenCalled(); expect(m.save).not.toHaveBeenCalled();
});
it("automatically saves trusted refreshes while retaining admin authorization for field writes",async()=>{
  expect((await (await GET()).json()).collection).toBe("saved");expect(m.save).toHaveBeenCalledOnce();
  const row=m.save.mock.calls[0][0][0];m.save.mockClear();
  m.auth.mockRejectedValueOnce(new AdminAuthError("denied",403));
  expect((await POST(req)).status).toBe(403); expect(m.save).not.toHaveBeenCalled();
  const saved=await (await POST(req)).json();expect(saved).toMatchObject({collection:"saved",vehicles:1});
  expect(m.save).not.toHaveBeenCalled();expect(row.measuredAt).toBe(weekday.getTime());expect(row.measurementSource).toBe("receiver");
  expect(JSON.stringify(row)).not.toContain("test-vehicle");expect(JSON.stringify(saved)).not.toContain("vehicleKey");
  vi.setSystemTime(+weekday+5000);m.save.mockResolvedValueOnce("duplicate");expect((await (await POST(req)).json()).collection).toBe("duplicate");
});
it.each(["closed","delayed"])("removes positions when storage blocks the frame as %s",async state=>{
  m.save.mockResolvedValueOnce(state);
  expect(await(await GET()).json()).toMatchObject({collection:state,data:[],stale:state==="delayed"});
});
it("withdraws positions that expire while the commit completes",async()=>{
  m.save.mockImplementationOnce(async()=>{vi.setSystemTime(+weekday+90_000);return "saved";});
  expect(await(await GET()).json()).toMatchObject({collection:"delayed",data:[],stale:true});
});

it.each(["invalid", "expired"])("keeps a valid sibling when another route's measurement is %s", async kind => {
  const now = date("2026-11-03", "08:30");
  vi.setSystemTime(now);
  const fresh = { ...payload().data[0], id: "fresh", routeid: 3 };
  const hwarangdae = { ...fresh, id: "hwarangdae", routeid: 1, status: 2 };
  m.receiver.mockImplementation(() => Response.json({
    ...payload(),
    rejectedMeasurements: [{ routeid: 4, status: 1 }, ...(kind === "invalid" ? [{ routeid: 1, status: 2 }] : [])],
    data: kind === "expired" ? [fresh, { ...hwarangdae, measuredAt: +now - 90_000 }] : [fresh],
  }));

  const { pilotPositions } = await import("@/lib/server/shuttle-pilot");
  expect(await pilotPositions(false)).toMatchObject({ collection: "ready", stale: false, delayedRouteIds: [1], data: [{ id: "fresh" }] });
  expect(m.save).not.toHaveBeenCalled();
  expect(await (await GET()).json()).toMatchObject({ collection: "saved", stale: false, delayedRouteIds: [1], data: [{ id: "fresh" }] });
  expect(m.save.mock.calls[0][0]).toEqual([expect.objectContaining({ routeId: 3 })]);
});

it("retains a scoped-only delay at the original receipt, then discards its scope when the whole frame expires", async () => {
  const now = date("2026-11-03", "08:30");
  vi.setSystemTime(now);
  const timestamp = new Date(+now - 1_000).toISOString();
  m.receiver.mockImplementation(() => Response.json({
    ...payload(), timestamp, rejectedMeasurements: [{ routeid: 1, status: 2 }, { routeid: 1, status: 2 }], data: [],
  }));
  expect(await (await GET()).json()).toMatchObject({ collection: "delayed", stale: true, timestamp, delayedRouteIds: [1], data: [] });
  expect((await POST(fieldRequest({ vehicleId: "test-vehicle", visitId: "seokgye-campus-departure", event: "departure", observedAt: +now }))).status).toBe(409);
  vi.setSystemTime(+now + 89_000);
  const expired = await (await GET()).json();
  expect(expired).toMatchObject({ collection: "delayed", stale: true, data: [] });
  expect(expired).not.toHaveProperty("delayedRouteIds");
  expect(m.save).not.toHaveBeenCalled();
});

it("keeps normal empty frames eligible for storage when a rejected measurement is outside the active direction", async () => {
  vi.setSystemTime(date("2026-12-16", "08:10"));
  const withOrigins = withOfficialShuttleOrigins(buses);
  m.buses.mockReturnValue(withOrigins);
  m.calendar.mockResolvedValue(shuttleCalendarForBuses(withOrigins, periods as ShuttleSpecialPeriods));
  m.receiver.mockImplementation(() => Response.json({ ...payload(), data: [], rejectedMeasurements: [{ routeid: 1, status: 2 }] }));
  const response = await (await GET()).json();
  expect(response).toMatchObject({ collection: "empty", stale: false, data: [] });
  expect(response).not.toHaveProperty("delayedRouteIds");
  expect(m.save.mock.calls[0][0]).toEqual([]);
});

it("reports row exclusions and accepted counts without recording vehicle identifiers", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
  const base = payload().data[0];
  m.receiver.mockImplementation(() => Response.json({
    ...payload(),
    rejectedMeasurements: [{ routeid: 4, status: 1 }, { routeid: 2, status: 1 }],
    data: [
      { ...base, id: "good-private-id" },
      { ...base, id: "duplicate-private-id" },
      { ...base, id: "duplicate-private-id" },
      { ...base, id: "other-private-id", routeid: 4 },
      { ...base, id: "old-private-id", measuredAt: +weekday - 90_000 },
      null,
    ],
  }));
  try {
    expect(await (await GET()).json()).toMatchObject({ collection: "saved", data: [{ id: "good-private-id" }] });
    const entries = log.mock.calls.filter(([tag]) => tag === "[shuttle-collection]").map(([, body]) => String(body));
    expect(entries).toHaveLength(1);
    expect(JSON.parse(entries[0])).toMatchObject({
      stage: "filter", mode: "passenger", outcome: "ready",
      counts: {
        receiverRows: 6, receiverRejectedDirections: 2, rejectedDirectionsOutsidePlan: 1,
        invalidRows: 1, directionRejectedAtReceipt: 1, timestampRejectedAtReceipt: 1,
        candidates: 3, duplicateRows: 2, directionRejectedAtSave: 0,
        expiredAtSave: 0, accepted: 1, delayedRoutes: 0, attempt: 1,
      },
    });
    expect(entries[0]).not.toMatch(/private-id|lat|lon/);
  } finally {
    log.mockRestore();
  }
});

it("refilters a vehicle that expires during the storage check and saves only the still-current sibling", async () => {
  const now = date("2026-11-03", "08:30");
  vi.setSystemTime(now);
  const position = payload().data[0];
  m.receiver.mockImplementation(() => Response.json({ ...payload(), data: [
    { ...position, id: "expiring", routeid: 1, status: 2, measuredAt: +now - 89_000 },
    { ...position, id: "still-current", routeid: 3, status: 1 },
  ] }));
  m.save.mockImplementationOnce(async (_rows, _receipt, writeBlock) => {
    vi.setSystemTime(+now + 1_000);
    return writeBlock() ?? "saved";
  });
  expect(await (await GET()).json()).toMatchObject({ collection: "saved", delayedRouteIds: [1], data: [{ id: "still-current" }] });
  expect(m.save.mock.calls.map(call => call[0].map((row: { routeId: number }) => row.routeId))).toEqual([[1, 3], [3]]);
});

it("drops an expired measurement after confirming a cached response without another receiver request", async () => {
  const now = date("2026-11-03", "08:30");
  vi.setSystemTime(now);
  const position = payload().data[0];
  m.receiver.mockImplementation(() => Response.json({ ...payload(), data: [
    { ...position, id: "expiring", routeid: 1, status: 2, measuredAt: +now - 89_000 },
  ] }));
  expect(await (await GET()).json()).toMatchObject({ data: [{ id: "expiring" }] });
  m.active.mockImplementationOnce(async () => {
    vi.setSystemTime(+now + 1_000);
    return { revision: 1 };
  });
  expect(await (await GET()).json()).toMatchObject({ collection: "delayed", stale: true, delayedRouteIds: [1], data: [] });
  expect(m.receiver).toHaveBeenCalledOnce();
  expect(m.save).toHaveBeenCalledOnce();
});

it("rejects stale/off-hours/local observations and clears ETA state on a fresh empty frame",async()=>{
  m.receiver.mockImplementationOnce(()=>Response.json({...payload(),stale:true}));
  expect((await (await POST(req)).json()).collection).toBe("delayed");
  m.receiver.mockImplementationOnce(()=>Response.json({...payload(),data:[]}));
  expect((await (await POST(req)).json()).collection).toBe("empty");
  m.receiver.mockImplementationOnce(()=>Response.json({...payload(),data:[{...payload().data[0],routeid:4}]}));
  expect((await (await POST(req)).json()).collection).toBe("empty");
  expect(m.save.mock.calls.every(call=>call[0].length===0)).toBe(true);m.save.mockClear();
  vi.stubEnv("VERCEL_ENV","preview");expect((await (await POST(req)).json()).collection).toBe("local");
  vi.stubEnv("VERCEL_ENV","production");m.receiver.mockImplementationOnce(()=>{const p=payload();vi.setSystemTime(date("2026-11-07"));return Response.json(p);});
  expect((await (await POST(req)).json()).collection).not.toBe("saved");expect(m.save).not.toHaveBeenCalled();
});

it("keeps collecting through a headway gap and the last trip",async()=>{
  for(const clock of ["10:25","12:20"]){
    vi.setSystemTime(date("2026-11-02",clock));
    m.receiver.mockImplementation(()=>Response.json({...payload(),data:[{...payload().data[0],routeid:1}]}));
    expect((await (await POST(req)).json()).collection).toBe("saved");
  }
});
it.each([
  ["2026-11-23","13:59",[]],
  ["2026-11-23","14:00",[2]],
  ["2026-11-23","14:29",[2]],
  ["2026-11-23","14:30",[2,3]],
  ["2026-11-24","08:59",[]],
  ["2026-11-24","09:00",[1]],
  ["2026-11-24","09:29",[1]],
  ["2026-11-24","09:30",[1,3]],
  ["2026-11-24","11:59",[1,3]],
  ["2026-11-24","12:00",[1,2,3]],
] as const)("only exposes and stores routes after the exam-day restart: %s %s",async(day,clock,routeIds)=>{
  vi.setSystemTime(date(day,clock));
  m.receiver.mockImplementation(()=>Response.json({...payload(),data:[1,2,3].map(routeid=>({...payload().data[0],id:`test-vehicle-${routeid}`,routeid,status:routeid===3?1:2}))}));
  const response=await(await GET()).json();
  expect(response.data.map((bus:{routeid:number})=>bus.routeid)).toEqual(routeIds);
  if(routeIds.length) expect(m.save.mock.calls[0][0].map((row:{routeId:number})=>row.routeId)).toEqual(routeIds);
  else {expect(m.receiver).not.toHaveBeenCalled();expect(m.save).not.toHaveBeenCalled();}
});
it.each(["2026-11-20","2026-11-25"])("retains the ordinary 15-minute collection lead outside exam days: %s",async day=>{
  vi.setSystemTime(date(day,"07:40"));
  m.receiver.mockImplementation(()=>Response.json({...payload(),data:[{...payload().data[0],routeid:3}]}));
  expect((await(await GET()).json()).data).toHaveLength(1);
  expect(m.save.mock.calls[0][0][0].routeId).toBe(3);
});
const fieldRequest=(event:unknown)=>new Request("https://example.invalid/campus/bus-info/preview/locations",{
  method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({event}),
});
it("accepts a bodyless POST represented by Next as an empty readable stream",async()=>{
  const request=new Request(req.url,{method:"POST",body:new ReadableStream({start(controller){controller.close();}}),duplex:"half"} as RequestInit);
  expect((await POST(request)).status).toBe(200);
  expect(m.save).toHaveBeenCalledOnce();
});
it("does not mix conflicting receiver rows under one vehicle key",async()=>{
  m.receiver.mockImplementationOnce(()=>Response.json({...payload(),data:[payload().data[0],{...payload().data[0],status:2}]}));
  expect((await (await POST(req)).json()).collection).toBe("empty");
  expect(m.save.mock.calls[0][0]).toEqual([]);
});
it("binds a field event to the authenticated receiver vehicle and its direction",async()=>{
  const event={vehicleId:"test-vehicle",visitId:"seokgye-campus-departure",event:"departure",observedAt:weekday.getTime()};
  expect((await POST(fieldRequest(event))).status).toBe(200);
  expect(m.save.mock.calls[0][3]).toMatchObject({...event,vehicleKey:expect.any(String)});
  expect((await POST(fieldRequest({...event,vehicleId:"not-received"}))).status).toBe(409);
  expect((await POST(fieldRequest({...event,visitId:"seokgye-taereung-7"}))).status).toBe(400);
});
it.each(["future","old","coordinates","badEvent","arrayEvent"])("rejects invalid field data: %s",async mode=>{
  const event:Record<string,unknown>={vehicleId:"test-vehicle",visitId:"seokgye-campus-departure",event:"arrival",observedAt:weekday.getTime()};
  if(mode==="future")event.observedAt=weekday.getTime()+60_000;
  if(mode==="old")event.observedAt=weekday.getTime()-180_000;
  if(mode==="coordinates")event.lat=37.64;
  if(mode==="badEvent")event.event="invented";
  if(mode==="arrayEvent")event.event=["arrival"];
  expect((await POST(fieldRequest(event))).status).toBe(400);
  expect(m.receiver).not.toHaveBeenCalled();expect(m.save).not.toHaveBeenCalled();
});


it("fences a raced revision and retries only unaffected route observations", async () => {
  const timetable = (times: string[]) => ({
    ...periods,specialPeriods:[{
      id:"same-id",name:"임시 운행",type:"replace",startDate:"2026-11-03",endDate:"2026-11-03",
      applicableDates:["2026-11-03"],routes:["shuttle-1"],replacementSchedules:{"shuttle-1":times},
    }],
  });
  m.calendar.mockResolvedValue(timetable(["11:30","12:00","13:00"]));
  m.receiver.mockImplementation(() => Response.json({
    ...payload(),data:[2,3].map(routeid => ({...payload().data[0],id:String(routeid),routeid})),
  }));
  m.save.mockImplementationOnce(async () => {
    m.active.mockResolvedValue({revision:2});
    m.calendar.mockResolvedValue(timetable(["11:30","12:00","13:30"]));
    return "schedule-changed";
  });

  const result = await (await GET()).json();
  expect(result.data.map((bus: {routeid:number})=>bus.routeid)).toEqual([3]);
  expect(m.save.mock.calls.map(call => [call[4],call[0].map((row:{routeId:number})=>row.routeId)])).toEqual([[1,[2,3]],[2,[3]]]);
  expect(m.save.mock.calls[1][0][0].planKey).toBe(m.save.mock.calls[0][0][1].planKey);
  expect(m.receiver).toHaveBeenCalledOnce();
});

it.each(["holiday", "expiry"])("closes an in-flight receiver frame when holiday coverage changes through %s", async change => {
  if (change === "expiry") {
    m.holidays.mockReturnValue({...holiday(),lastSuccessAt:new Date(+weekday-3*86400_000+1000).toISOString()});
  }
  m.receiver.mockImplementation(() => {
    const frame = payload();
    if (change === "expiry") vi.setSystemTime(+weekday+2000);
    else {
      m.active.mockResolvedValue({revision:2});
      m.holidays.mockReturnValue({...holiday(),holidays:[{date:"2026-11-03",names:["휴일"]}]});
    }
    return Response.json(frame);
  });

  expect(await (await GET()).json()).toMatchObject({collection:"closed",data:[]});
  expect(m.save).not.toHaveBeenCalled();
});


it.each([
  ["2026-11-03", "12:00", 3, [1]],
  ["2026-12-16", "08:10", 1, [1]],
  ["2026-12-16", "08:18", 1, [1, 2]],
] as const)("collects the mapped directions of the dated origin tables on %s at %s", async (day, time, routeid, allowedStatuses) => {
  vi.setSystemTime(date(day, time));
  const withOrigins = withOfficialShuttleOrigins(buses);
  m.buses.mockReturnValue(withOrigins);
  m.calendar.mockResolvedValue(shuttleCalendarForBuses(withOrigins, periods as ShuttleSpecialPeriods));
  m.receiver.mockImplementation(() => Response.json({
    ...payload(),data:[1,2].map(status => ({...payload().data[0],id:String(status),routeid,status})),
  }));

  const result = await (await GET()).json();
  expect(result.data.map((bus:{status:number})=>bus.status)).toEqual(allowedStatuses);
  const rows = m.save.mock.calls[0][0] as { status: number; schoolDeparture?: true }[];
  expect(rows.map(row => row.status)).toEqual(allowedStatuses);
  expect(rows.filter(row => row.schoolDeparture).map(row => row.status)).toEqual(routeid === 1 ? [1] : []);
});


it("retains the existing Byeollae campus loop mapping when no separate station timetable applies", async () => {
  m.buses.mockReturnValue(buses.map(bus=>({ ...bus, regularProfiles: undefined })));
  m.receiver.mockImplementation(() => Response.json({
    ...payload(),data:[{...payload().data[0],routeid:3,status:2}],
  }));
  const result = await (await GET()).json();
  expect(result.data).toEqual([expect.objectContaining({routeid:3,status:2})]);
  expect(m.save.mock.calls[0][0].map((row:{status:number})=>row.status)).toEqual([2]);
});
