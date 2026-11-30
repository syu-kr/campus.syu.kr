import type { PublicHolidaySnapshot, ShuttleBusSchedule, ShuttleSpecialPeriods } from "@/types";
import { applyShuttleSpecialPeriods, getShuttleDayStatus, getShuttleScheduleType, isDateInSpecialPeriod, timeToMinutes } from "./shuttle-schedule";
import { etaServiceDate } from "./shuttle-eta";
import { shuttleScheduleIds, type ShuttleRoute } from "./shuttle-visits";
import { getKoreaDateTimeParts } from "./korea-time";
import { legacyShuttleOrigins, regularShuttleTimes } from "./shuttle-regular";

function serviceSchedule(route: ShuttleRoute, now: Date, buses: ShuttleBusSchedule[], periods: ShuttleSpecialPeriods, holidays: PublicHolidaySnapshot) {
  const date = etaServiceDate(now.getTime()), id = shuttleScheduleIds[route];
  const bus = buses.find(candidate => candidate.id === id);
  if (!bus) return;
  const day = getShuttleDayStatus({ dateString: date, specialPeriods: periods, holidays, now });
  const { dayOfWeek } = getKoreaDateTimeParts(now);
  if (dayOfWeek === 0 || dayOfWeek === 6 || day.holiday.status !== "not-holiday" ||
    periods.closedDates?.some(closure => closure.date === date)) return;

  const onDate = periods.specialPeriods.filter(period => isDateInSpecialPeriod(period, date));
  const applicable = onDate.filter(period => period.routes.includes(id) || period.routes.includes("all"));
  if (day.operationStatus === "exception") {
    const times = day.serviceExceptions.filter(exception => exception.routeId === id).flatMap(exception => exception.times);
    if (times.length) return { date, pattern: `exception:${date}`, times, applicable };
    return;
  }

  const type = getShuttleScheduleType(now, periods);
  // A school-wide interval notice may have no route IDs. Its regular timetable is unsafe.
  if (day.operationStatus !== "regular" || !type || onDate.some(period => !period.routes.length)) return;
  const times = applyShuttleSpecialPeriods({ buses: [bus], dateString: date, specialPeriods: periods }).buses[0].schedules[type];
  if (!times.some(time => timeToMinutes(time) !== null) && !applicable.some(period => period.daytimeIntervals)) return;
  const origin = route === "hwarangdae" ? "campus" : route === "byeollae" ? "byeollae" : undefined;
  const additionalOrigin = Boolean(origin && regularShuttleTimes(bus, origin, type, date).length);
  return { date, pattern: [type, ...applicable.map(period => period.id).sort()].join(":"), times, applicable, additionalOrigin };
}

export function servicePattern(route: ShuttleRoute, now: Date, buses: ShuttleBusSchedule[], periods: ShuttleSpecialPeriods, holidays: PublicHolidaySnapshot) {
  return serviceSchedule(route, now, buses, periods, holidays)?.pattern;
}

function shuttleCollectionLeadMinutes(pattern: string) {
  // Exam transport before the published restart may not serve regular passengers.
  return pattern.includes(":essay-exam-") ? 0 : 15;
}

export const shuttleOperationalRoutes = ["hwarangdae", "seokgye", "byeollae"] as const;

export function effectiveShuttlePlan(route: ShuttleRoute, now: Date, buses: ShuttleBusSchedule[], periods: ShuttleSpecialPeriods, holidays: PublicHolidaySnapshot) {
  const service = serviceSchedule(route, now, buses, periods, holidays);
  if (!service || service.applicable.some(period => period.daytimeIntervals || period.additionalServices?.length)) return;

  const { date, pattern, times } = service;
  const minutes = [...new Set(times.map(timeToMinutes).filter((value): value is number => value !== null))].sort((a, b) => a - b);
  if (!minutes.length) return;

  const start = Date.parse(`${date}T00:00:00+09:00`);
  const departures = minutes.map(value => start + value * 60_000);
  const opensAt = departures[0] - shuttleCollectionLeadMinutes(pattern) * 60_000;
  // Keep observing through the 30th minute after the last published departure.
  const closesAt = departures[departures.length - 1] + 31 * 60_000;
  // GPS reports direction, so a separate origin cannot be identified as a continuation of the legacy route.
  const vehicleStatuses = !("additionalOrigin" in service) || !service.additionalOrigin ? [1, 2]
    : route === "hwarangdae" ? [2] : [1];
  const stopCount = route === "byeollae" && !vehicleStatuses.includes(2) ? 2 : undefined;
  return { pattern, date, vehicleStatuses, stopCount, origin: legacyShuttleOrigins[shuttleScheduleIds[route]], departures, opensAt, closesAt, collectionOpen: +now >= opensAt && +now < closesAt };
}

export function pilotVehicleStatuses(now: Date, buses: ShuttleBusSchedule[], periods: ShuttleSpecialPeriods, holidays: PublicHolidaySnapshot) {
  return new Map(shuttleOperationalRoutes.flatMap((route, index) => {
    const plan = effectiveShuttlePlan(route, now, buses, periods, holidays);
    return plan?.collectionOpen ? [[index + 1, plan.vehicleStatuses] as const] : [];
  }));
}

export function pilotRoutes(now: Date, buses: ShuttleBusSchedule[], periods: ShuttleSpecialPeriods, holidays: PublicHolidaySnapshot) {
  return [...pilotVehicleStatuses(now, buses, periods, holidays).keys()];
}
