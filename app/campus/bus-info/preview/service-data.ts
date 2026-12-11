import type { BusLocation, PublicHolidaySnapshot, ShuttleBusSchedule, ShuttleSpecialPeriods } from "@/types";
import type { LiveDataResponse } from "@/types/live-data";
import { applyShuttleSpecialPeriods, getShuttleDayStatus, getShuttleExceptionBuses, getShuttleScheduleType, isDateInSpecialPeriod } from "@/lib/shuttle-schedule";
import { koreaDateKey, shiftPreviewDate, sortedDepartures, upcomingDepartures, validPreviewDate } from "./preview-timetable";
import type { Point, PreviewRoute, PreviewScheduleType, StopName } from "./preview-data";
import { shuttlePlaces } from "@/lib/shuttle-visits";
import { projectLegacyShuttleBuses } from "@/lib/shuttle-regular";
import { hasCurrentShuttleMeasurement, SHUTTLE_LOCATION_MAX_AGE_MS, shuttleDelayedRouteIds } from "@/lib/shuttle-location";

export type ShuttleServiceData = {
  buses: ShuttleBusSchedule[]; specialPeriods: ShuttleSpecialPeriods; holidays: PublicHolidaySnapshot;
  nowISO: string; source: "firebase-storage" | "bundled-fallback" | "imported-snapshot" | "unavailable"; version: string;
  retrievedAt?:string; guideCorrections?:boolean; activeRevision?: number; scheduleVersion?: string; referenceOnly?: true;
};
export function isShuttleReferenceOnly(data: ShuttleServiceData) {
  return data.referenceOnly === true || data.source === "bundled-fallback";
}
type PlaceStop = { name: StopName; exit?: number; point: Point; placeId: string };
export type ServiceRoute = Omit<PreviewRoute,"stops"> & { scheduleId: string; locationRouteId: number; stops: PlaceStop[] };
export const schoolBusSource = "https://www.syu.ac.kr/school-life/school-bus/";

// Places search, 2026-10-30: registered places/exits, not field-verified boarding points.
// The official page reconfirmed Exit 2 on 2026-10-31; the older schedule JSON says Exit 3.
const {school,hwarang2,hwarang5,taereung6,taereung7,seokgye,byeollae}=shuttlePlaces;
export const serviceRoutes:ServiceRoute[]=[
  {id:"hwarangdae",scheduleId:"shuttle-0",locationRouteId:1,name:"hwarangdae",color:"#3b82f6",oneWay:true,target:1,stops:[hwarang5,school],legs:[]},
  {id:"seokgye",scheduleId:"shuttle-1",locationRouteId:2,name:"seokgye",color:"#10b981",target:3,stops:[school,hwarang2,taereung6,seokgye,taereung7,school],legs:[]},
  {id:"byeollae",scheduleId:"shuttle-2",locationRouteId:3,name:"byeollae",color:"#f59e0b",target:1,stops:[school,byeollae,school],legs:[]},
];
export const serviceOutboundRoute:ServiceRoute={...serviceRoutes[0],id:"hwarangdae-outbound",stops:[school,hwarang5]};

export function serviceTimetable({route,date,now,view="auto",data}: {
  route:PreviewRoute; date:string; now:Date; view?:"auto"|PreviewScheduleType; data:ShuttleServiceData;
}) {
  const scheduleId=serviceRoutes.find(item=>item.id===route.id)?.scheduleId;
  const bus=data.buses.find(item=>item.id===scheduleId);
  const periods=data.specialPeriods.specialPeriods.filter(period=>period.routes.includes("all")||period.routes.includes(scheduleId??""));
  const calendar={...data.specialPeriods,specialPeriods:periods};
  const day=getShuttleDayStatus({dateString:date,specialPeriods:calendar,holidays:data.holidays,now});
  const officialDepartures=day.serviceExceptions.filter(item=>item.routeId===scheduleId);
  const official=day.operationStatus==="exception";
  const calendarClosed=day.operationStatus==="closed"||official&&!officialDepartures.length;
  const applicable=periods.filter(period=>isDateInSpecialPeriod(period,date));
  const period=official?null:applicable[0]??null;
  const scheduleType=validPreviewDate(date)?getShuttleScheduleType(new Date(`${date}T12:00:00+09:00`),calendar):null;
  const activeType:PreviewScheduleType=!calendarClosed&&(applicable.length||official)?"special":"regular";
  const type=view==="auto"?activeType:view;
  const referenceOnly=isShuttleReferenceOnly(data);
  let status:"ready"|"closed"|"unknown"|"unavailable"|"no-special"=
    data.source==="unavailable"||!bus?"unavailable":referenceOnly?"unknown":calendarClosed?"closed":day.operationStatus==="unconfirmed"?"unknown":!scheduleType&&!official?"unavailable":"ready";
  if(status==="ready"&&type==="special"&&!applicable.length&&!official) status="no-special";
  const suspended=status==="ready"&&type==="special"&&!official&&scheduleId!==undefined&&applicable.some(period=>{
    const replacement=period.replacementSchedules?.[scheduleId];
    return Array.isArray(replacement)&&replacement.length===0;
  });
  if(suspended) status="closed";
  const buses=!bus||status==="closed"||data.source==="unavailable"?[]:type==="regular"?projectLegacyShuttleBuses([bus],calendar,date):official?getShuttleExceptionBuses([bus],officialDepartures):applyShuttleSpecialPeriods({buses:[bus],dateString:date,specialPeriods:calendar}).buses;
  const scheduledTimes=sortedDepartures(buses[0]?.schedules[scheduleType??"mondayToThursday"]??[]);
  const times=status==="ready"?scheduledTimes:[];
  return {status,type,activeType,reference:referenceOnly||type!==activeType,scheduleType,times,scheduledTimes,period,suspended};
}

export function nextScheduledService({route,now,data}:{route:PreviewRoute;now:Date;data:ShuttleServiceData}) {
  const today=koreaDateKey(now);
  // shortcut: Search 14 days; extend for longer closures. Gaps cannot confirm the next service.
  for(let offset=0;offset<14;offset++) {
    const date=shiftPreviewDate(today,offset);
    const timetable=serviceTimetable({route,date,now,data});
    if(timetable.status!=="ready"&&timetable.status!=="closed") return null;
    const departure=upcomingDepartures(timetable.times,date,now)[0];
    if(departure) return {date,...departure};
  }
  return null;
}

const noLocations:BusLocation[]=[];
const noDelayedRoutes:number[]=[];
export type ShuttleLocationResponse=LiveDataResponse<BusLocation[]> & {collection?:string; delayedRouteIds?:number[]};

export function receivedLocationState(response:ShuttleLocationResponse|undefined,failed:boolean,now:Date) {
  const unavailable={available:false,locations:noLocations,stale:true,timestamp:null,delayedRouteIds:noDelayedRoutes,globallyDelayed:false};
  if(failed||!response?.success||!Array.isArray(response.data)||response.sourceStatus==="error"||response.collection==="closed") return unavailable;

  const receipt=Date.parse(response.timestamp);
  const nowMs=now.getTime();
  const age=nowMs-receipt;
  if(!Number.isFinite(age)||age< -300_000||age>=SHUTTLE_LOCATION_MAX_AGE_MS) return {...unavailable,globallyDelayed:true};

  const knownRoute=(id:number)=>serviceRoutes.some(route=>route.locationRouteId===id);
  const declared=Array.isArray(response.delayedRouteIds)?response.delayedRouteIds.filter(knownRoute):noDelayedRoutes;
  const current={...unavailable,available:true,stale:false,timestamp:response.timestamp};
  if(response.stale||response.sourceStatus!=="fresh") {
    if(response.stale&&response.sourceStatus==="stale"&&response.collection==="delayed"&&!response.data.length) {
      const delayedRouteIds=shuttleDelayedRouteIds(noLocations,declared);
      if(delayedRouteIds.length) return {...current,delayedRouteIds};
    }
    return {...unavailable,globallyDelayed:true};
  }

  const measurementClock=Math.max(nowMs,receipt);
  const locations:BusLocation[]=[];
  const expiredRouteIds:number[]=[];
  for(const bus of response.data) {
    const withinReceipt=bus.measuredAt===undefined||bus.measuredAt<=receipt;
    if(withinReceipt&&hasCurrentShuttleMeasurement(bus,measurementClock)) locations.push(bus);
    else if(knownRoute(bus.routeid)) expiredRouteIds.push(bus.routeid);
  }
  return {...current,locations:locations.length===response.data.length?response.data:locations,
    delayedRouteIds:shuttleDelayedRouteIds(locations,[...declared,...expiredRouteIds])};
}
