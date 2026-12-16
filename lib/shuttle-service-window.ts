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
  const publishedSchoolTimes = route === "hwarangdae" && type.endsWith("Vacation")
    ? regularShuttleTimes(bus, "campus", type, date, { calendar: periods, allowLegacy: false })
    : [];
  const schoolTimes = applicable.length ? [] : publishedSchoolTimes;
  if (![...times, ...schoolTimes].some(time => timeToMinutes(time) !== null) && !applicable.some(period => period.daytimeIntervals)) return;
  const separateByeollaeOrigin = route === "byeollae" && regularShuttleTimes(bus, "byeollae", type, date).length > 0;
  return { date, pattern: [type, ...applicable.map(period => period.id).sort()].join(":"), times, applicable, schoolTimes, separateByeollaeOrigin,
    suppressSchoolDirection: applicable.length > 0 && publishedSchoolTimes.length > 0 };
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
  const start = Date.parse(`${date}T00:00:00+09:00`);
  const atDepartures = (values: string[]) => [...new Set(values.map(timeToMinutes).filter((value): value is number => value !== null))]
    .sort((a, b) => a - b).map(value => start + value * 60_000);
  const departures = atDepartures(times);
  const schoolDepartures = atDepartures("schoolTimes" in service ? service.schoolTimes ?? [] : []);
  if (!departures.length && !schoolDepartures.length) return;

  const lead = shuttleCollectionLeadMinutes(pattern) * 60_000;
  const window = (side: number[]) => side.length ? { opensAt: side[0] - lead, closesAt: side.at(-1)! + 31 * 60_000 } : undefined;
  const inWindow = (bounds: ReturnType<typeof window>) => !!bounds && +now >= bounds.opensAt && +now < bounds.closesAt;
  const allDepartures = [...departures, ...schoolDepartures];
  const { opensAt, closesAt } = window(allDepartures.sort((a, b) => a - b))!;
  const schoolWindow = window(schoolDepartures);
  const stationWindow = window(departures);
  const schoolDepartureOpen = inWindow(schoolWindow);
  const stationDepartureOpen = inWindow(stationWindow);
  const separateByeollaeOrigin = "separateByeollaeOrigin" in service && service.separateByeollaeOrigin;
  const suppressSchoolDirection = "suppressSchoolDirection" in service && service.suppressSchoolDirection;
  const vehicleStatuses = schoolDepartures.length
    ? [...(schoolDepartureOpen ? [1] : []), ...(stationDepartureOpen ? [2] : [])]
    : suppressSchoolDirection ? [2] : separateByeollaeOrigin ? [1] : [1, 2];
  const collectionOpen = schoolDepartureOpen || stationDepartureOpen;
  return {
    pattern, date, vehicleStatuses, stopCount: separateByeollaeOrigin ? 2 : undefined,
    origin: legacyShuttleOrigins[shuttleScheduleIds[route]], departures, opensAt, closesAt, collectionOpen,
    ...(schoolWindow && { schoolDepartures, schoolWindow, stationWindow, schoolDepartureOpen, stationDepartureOpen }),
  };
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
