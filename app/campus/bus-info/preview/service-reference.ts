import type { ShuttleSpecialPeriod } from "@/types";
import { applyShuttleSpecialPeriods, getShuttleDayStatus, getShuttleScheduleType, isDateInSpecialPeriod, isReplacementSpecialPeriod } from "@/lib/shuttle-schedule";
import { koreaDateKey, shiftPreviewDate, sortedDepartures, validPreviewDate } from "./preview-timetable";
import { serviceTimetable, type ServiceRoute, type ShuttleServiceData } from "./service-data";
import { findRegularWeekday, legacyShuttleOrigins, regularShuttleTimes, withOfficialShuttleOrigins } from "@/lib/shuttle-regular";
import type { ShuttleRegularProfile } from "@/types";

function periodDates(period:ShuttleSpecialPeriod) {
  if(period.applicableDates.length) return period.applicableDates.filter(validPreviewDate);
  if(!validPreviewDate(period.startDate)||!validPreviewDate(period.endDate)) return [];
  return Array.from({length:Math.max(0,Math.min(366,Math.round((Date.parse(period.endDate)-Date.parse(period.startDate))/86400000)+1))},(_,i)=>shiftPreviewDate(period.startDate,i));
}

export function referenceTables(route:ServiceRoute,now:Date,data:ShuttleServiceData) {
  const date=koreaDateKey(now),current=serviceTimetable({route,date,now,data});
  const schedule=getShuttleScheduleType(now,data.specialPeriods),vacation=schedule?.includes("Vacation")??false;
  const online=data.specialPeriods.specialPeriods.filter(p=>p.id.startsWith("online-class-week")&&
    (p.routes.includes("all")||p.routes.includes(route.scheduleId))&&
    (p.applicableDates.length?p.applicableDates.some(day=>day>=date):p.endDate>=date))
    .sort((a,b)=>a.startDate.localeCompare(b.startDate));
  const period=online.find(p=>isDateInSpecialPeriod(p,date))??online[0];
  const affects=!!period&&(period.routes.includes("all")||period.routes.includes(route.scheduleId));
  const activeOnline=!!period&&isDateInSpecialPeriod(period,date);
  const confirmed=current.status==="ready"||current.suspended;
  const exception=confirmed&&current.activeType==="special"&&!current.period?.id.startsWith("online-class-week");
  const candidates=data.specialPeriods.specialPeriods.filter(p=>!p.id.startsWith("online-class-week")&&
    (p.routes.includes("all")||p.routes.includes(route.scheduleId)));
  const activeOrUpcoming=candidates.filter(p=>periodDates(p).some(day=>day>=date));
  // Older replacement notices can be split across several rows sharing a source.
  const legacySources=new Set(activeOrUpcoming.filter(p=>!p.noticeId&&isReplacementSpecialPeriod(p)&&p.sourceUrl).map(p=>p.sourceUrl));
  const specialPeriods=candidates.filter(p=>activeOrUpcoming.includes(p)||
    (!p.noticeId&&isReplacementSpecialPeriod(p)&&legacySources.has(p.sourceUrl)));
  const officialDates=[...new Set((data.specialPeriods.serviceExceptions??[])
    .filter(item=>item.routeId===route.scheduleId&&item.date>=date&&validPreviewDate(item.date)).map(item=>item.date))]
    .filter(day=>getShuttleDayStatus({dateString:day,specialPeriods:data.specialPeriods,holidays:data.holidays,now})
      .serviceExceptions.some(item=>item.routeId===route.scheduleId));
  const specialDates=[...new Set([...specialPeriods.flatMap(p=>periodDates(p).filter(day=>!p.noticeId||day>=date)),...officialDates])].sort();
  const bus=withOfficialShuttleOrigins(data.buses).find(item=>item.id===route.scheduleId);
  const hasVacation=route.id==="hwarangdae"||!!bus?.regularProfiles?.some(p=>p.season==="vacation");
  const regularDates = (season: ShuttleRegularProfile["season"]) => {
    const dates = (bus?.regularProfiles ?? []).flatMap(profile => {
      const firstDate = profile.season === season ? findRegularWeekday(profile) : undefined;
      return firstDate && firstDate > date ? [firstDate] : [];
    });
    return [...new Set(dates)].sort();
  };
  const currentKey=confirmed?(exception?"exception":activeOnline?"online":vacation&&hasVacation?"vacation":vacation?null:"semester"):null;
  const defaultSpecialDate=exception?date:specialDates.find(day=>day>date)??specialDates.find(day=>day===date);
  return {date,vacation,period,affects,current,currentKey,hasVacation,regularDates,defaultKey:currentKey??"semester",defaultFriday:new Date(`${date}T12:00:00Z`).getUTCDay()===5,exception,
    specialDates,defaultSpecialDate};
}
export function referenceTimes(route:ServiceRoute,now:Date,data:ShuttleServiceData,key:string,friday:boolean,selectedDate?:string,origin?:ShuttleRegularProfile["origin"]) {
  const context=referenceTables(route,now,data),bus=withOfficialShuttleOrigins(data.buses).find(item=>item.id===route.scheduleId);
  if(!bus||data.source==="unavailable") return [];
  if(key==="exception") {
    const date=selectedDate??context.defaultSpecialDate;
    return date&&context.specialDates.includes(date)?serviceTimetable({route,date,now,data}).scheduledTimes:[];
  }
  const type=key==="vacation"?(friday?"fridayVacation":"mondayToThursdayVacation"):(friday?"friday":"mondayToThursday");
  if(key!=="online") {
    if (selectedDate && (key === "semester" || key === "vacation") && !context.regularDates(key).includes(selectedDate)
      && !(key === "vacation" && data.specialPeriods.vacationPeriods.some(period => period.startDate === selectedDate))) return [];
    const departureOrigin=origin??legacyShuttleOrigins[bus.id as keyof typeof legacyShuttleOrigins];
    const times = departureOrigin ? regularShuttleTimes(bus, departureOrigin, type, selectedDate ?? context.date, {
      calendar: data.specialPeriods, reference: !selectedDate && context.currentKey !== key,
    }) : bus.schedules[type];
    return sortedDepartures(times);
  }
  const period=context.period;
  if(!period) return [];
  if(!context.affects) return sortedDepartures(bus.schedules[type]);
  const dates=periodDates(period);
  const date=dates.find(value=>{const day=new Date(`${value}T12:00:00Z`).getUTCDay();return friday?day===5:day>=1&&day<=4;});
  if(!date) return [];
  return sortedDepartures(applyShuttleSpecialPeriods({buses:[bus],dateString:date,specialPeriods:{...data.specialPeriods,specialPeriods:[period]}}).buses[0].schedules[type]);
}
