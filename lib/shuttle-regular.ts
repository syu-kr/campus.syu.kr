import type { ShuttleBusSchedule, ShuttleRegularProfile, ShuttleScheduleType, ShuttleSpecialPeriods } from "../types/transit";
import canonical from "../public/data/shuttle-bus-schedule.json";
import { getKoreaDateTimeParts } from "./korea-time";

export const regularScheduleKeys = ["mondayToThursday", "friday", "mondayToThursdayVacation", "fridayVacation"] as const;
export const shuttleAdminWinter = { id: "winter-2026", name: "동계방학", startDate: "2026-12-15", endDate: "2027-01-12", scheduleType: "vacation" } as const;

export const legacyShuttleOrigins = {
  "shuttle-0": "hwarangdae",
  "shuttle-1": "campus",
  "shuttle-2": "campus",
} as const;

export function shuttleKoreaDate(now: Date): string {
  const { year, month, date } = getKoreaDateTimeParts(now);
  return [String(year), String(month).padStart(2, "0"), String(date).padStart(2, "0")].join("-");
}

export function shuttleDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function shuttleDateRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const end = Date.parse(endDate + "T00:00:00Z");
  for (let day = Date.parse(startDate + "T00:00:00Z"); day <= end; day += 86_400_000) {
    dates.push(new Date(day).toISOString().slice(0, 10));
  }
  return dates;
}

export function matchesRegularWeekday(dayGroup: ShuttleRegularProfile["dayGroup"], date: string): boolean {
  const day = new Date(date + "T00:00:00Z").getUTCDay();
  return dayGroup === "friday" ? day === 5 : day >= 1 && day <= 4;
}

export function findRegularWeekday(
  { dayGroup, startDate, endDate }: Pick<ShuttleRegularProfile, "dayGroup" | "startDate" | "endDate">,
  from: "start" | "end" = "start",
): string | undefined {
  if (!shuttleDate(startDate) || !shuttleDate(endDate) || startDate > endDate) return;
  const start = Date.parse((from === "start" ? startDate : endDate) + "T00:00:00Z");
  const step = from === "start" ? 86_400_000 : -86_400_000;
  for (let index = 0; index < 7; index++) {
    const date = new Date(start + index * step).toISOString().slice(0, 10);
    if (date < startDate || date > endDate) return;
    if (matchesRegularWeekday(dayGroup, date)) return date;
  }
}

export function shuttleRegularOriginAllowed(profile: Pick<ShuttleRegularProfile, "routeId" | "origin" | "season">): boolean {
  return profile.origin === legacyShuttleOrigins[profile.routeId]
    || profile.routeId === "shuttle-0" && profile.origin === "campus" && profile.season === "vacation"
    || profile.routeId === "shuttle-2" && profile.origin === "byeollae" && profile.season === "semester";
}

export function confirmedShuttleRegularPeriods(calendar: ShuttleSpecialPeriods, season: ShuttleRegularProfile["season"]) {
  const periods = season === "semester" ? calendar.semesterPeriods : calendar.vacationPeriods;
  return periods.filter(period => period.scheduleType === season && !period.id.startsWith("regular-")
    && shuttleDate(period.startDate) && shuttleDate(period.endDate) && period.startDate <= period.endDate);
}

export function withOfficialShuttleOrigins(buses: ShuttleBusSchedule[]): ShuttleBusSchedule[] {
  const profiles = canonical.flatMap(bus => bus.regularProfiles ?? []) as ShuttleRegularProfile[];
  return buses.map(bus => bus.regularProfiles !== undefined ? bus : {
    ...bus,
    ...(profiles.some(profile => profile.routeId === bus.id) ? { regularProfiles: profiles.filter(profile => profile.routeId === bus.id) } : {}),
  });
}

export function shuttleCalendarForBuses(buses: ShuttleBusSchedule[], calendar: ShuttleSpecialPeriods): ShuttleSpecialPeriods {
  const semesterPeriods = [...calendar.semesterPeriods];
  const vacationPeriods = [...calendar.vacationPeriods];
  if (!vacationPeriods.some(period => period.startDate <= shuttleAdminWinter.endDate && period.endDate >= shuttleAdminWinter.startDate)) {
    vacationPeriods.push(shuttleAdminWinter);
  }
  for (const profile of buses.flatMap(bus => bus.regularProfiles ?? [])) {
    const periods = profile.season === "semester" ? semesterPeriods : vacationPeriods;
    if (periods.some(period => period.startDate <= profile.startDate && period.endDate >= profile.endDate)) continue;
    periods.push({
      id: "regular-" + profile.id,
      name: profile.season === "semester" ? "학기중" : "방학",
      startDate: profile.startDate,
      endDate: profile.endDate,
      scheduleType: profile.season,
    });
  }
  return { ...calendar, semesterPeriods, vacationPeriods };
}

function shuttleSeasonOn(calendar: ShuttleSpecialPeriods, date: string): ShuttleRegularProfile["season"] | null {
  const includes = (period: {startDate:string;endDate:string}) => period.startDate <= date && period.endDate >= date;
  if (calendar.vacationPeriods.some(includes)) return "vacation";
  if (calendar.semesterPeriods.some(includes)) return "semester";
  return null;
}

export function regularShuttleTimes(
  bus: ShuttleBusSchedule, origin: ShuttleRegularProfile["origin"], key: ShuttleScheduleType, date: string,
  { calendar, reference = false, allowLegacy = true }: { calendar?: ShuttleSpecialPeriods; reference?: boolean; allowLegacy?: boolean } = {},
): string[] {
  const season = key.endsWith("Vacation") ? "vacation" : "semester";
  const dayGroup = key.startsWith("friday") ? "friday" : "mondayToThursday";
  // A profile from an earlier term must not supply this term's reference timetable.
  const termStart = calendar ? confirmedShuttleRegularPeriods(calendar, season)
    .filter(period => period.startDate <= date && date <= period.endDate)
    .map(period => period.startDate).sort().at(-1) : undefined;
  const profiles = (bus.regularProfiles ?? [])
    .filter(profile => profile.origin === origin && profile.season === season && profile.dayGroup === dayGroup
      && (!termStart || profile.endDate >= termStart) && findRegularWeekday(profile))
    .sort((left, right) => right.startDate.localeCompare(left.startDate));
  const started = profiles.filter(profile => profile.startDate <= date);
  const profile = started.find(item => date <= item.endDate);
  if (profile) return profile.times;
  const defaultOrigin = legacyShuttleOrigins[bus.id as keyof typeof legacyShuttleOrigins];
  // A confirmed calendar can extend after approval of a bounded profile.
  if (allowLegacy && origin === defaultOrigin && (termStart || !started.length)) return bus.schedules[key];
  return reference ? started[0]?.times ?? [] : [];
}

export function projectLegacyShuttleBuses(buses: ShuttleBusSchedule[], calendar: ShuttleSpecialPeriods, date: string, keepProfiles = false, compatibility = false): ShuttleBusSchedule[] {
  const currentSeason = shuttleSeasonOn(calendar, date);
  return buses.map(bus => {
    const { regularProfiles, ...legacy } = bus;
    const origin = legacyShuttleOrigins[bus.id as keyof typeof legacyShuttleOrigins];
    const schedules = { ...bus.schedules };
    if (origin) {
      for (const key of regularScheduleKeys) {
        const season = key.endsWith("Vacation") ? "vacation" : "semester";
        const periods = season === "vacation" ? calendar.vacationPeriods : calendar.semesterPeriods;
        const allowLegacy = (!compatibility && currentSeason !== season) || periods.some(period =>
          !period.id.startsWith("regular-") && period.startDate <= date && (season !== currentSeason || date <= period.endDate));
        schedules[key] = regularShuttleTimes(bus, origin, key, date, { calendar, reference: season !== currentSeason, allowLegacy });
      }
    }
    return { ...legacy, schedules, ...(keepProfiles && regularProfiles ? { regularProfiles } : {}) };
  });
}
