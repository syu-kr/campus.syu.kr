import { createHash } from "node:crypto";
import type { PublicHolidaySnapshot } from "../types/public-holidays";
import type { ShuttleBusSchedule, ShuttleRegularProfile, ShuttleSpecialPeriod, ShuttleSpecialPeriods } from "../types/transit";
import { shuttleAdminRouteIds, type ShuttleAdminCandidate, type ShuttleAdminDraft, type ShuttleAdminIssue, type ShuttleAdminPreview, type ShuttleAdminRouteDate, type ShuttleAdminRouteId, type ShuttleRegularRestoreScope, type ShuttleSpecialDraftRow } from "../types/shuttle-admin";
import { applyShuttleSpecialPeriods, getShuttleDayStatus, getShuttleExceptionBuses, getShuttleScheduleType, isDateInSpecialPeriod, isReplacementSpecialPeriod } from "./shuttle-schedule";
import { legacyShuttleOrigins, regularScheduleKeys, regularShuttleTimes, shuttleAdminWinter, shuttleCalendarForBuses, shuttleDate, shuttleDateRange, shuttleKoreaDate, shuttleRegularOriginAllowed, withOfficialShuttleOrigins } from "./shuttle-regular";
import { getKoreaDateTimeParts } from "./korea-time";

const idPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

export type ShuttleAdminBase = { buses: ShuttleBusSchedule[]; calendar: ShuttleSpecialPeriods; holidays: PublicHolidaySnapshot };
export type ShuttleAdminChange = { candidate: ShuttleAdminCandidate; changes: ShuttleAdminPreview["changes"]; issues: ShuttleAdminIssue[]; historicalDates?: string[] };
export class ShuttleAdminInputError extends Error {
  constructor(public field: string, message = "입력값을 확인해 주세요.", public rowId?: string) { super(message); }
}

export function shuttleAdminObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ShuttleAdminInputError("body");
  return value as Record<string, unknown>;
}

export function shuttleAdminId(value: unknown, field = "id"): string {
  if (typeof value !== "string" || !idPattern.test(value)) throw new ShuttleAdminInputError(field, "식별자가 올바르지 않습니다.");
  return value;
}

export function shuttleAdminText(value: unknown, field: string, limit: number): string {
  if (typeof value !== "string" || !value.trim() || value.length > limit) throw new ShuttleAdminInputError(field);
  return value.trim();
}

function routeId(value: unknown): ShuttleAdminRouteId {
  if (!shuttleAdminRouteIds.some(id => id === value)) throw new ShuttleAdminInputError("routeId", "노선을 선택해 주세요.");
  return value as ShuttleAdminRouteId;
}

function single<T extends string>(value: unknown, values: readonly T[], field: string): T {
  if (!values.some(item => item === value)) throw new ShuttleAdminInputError(field);
  return value as T;
}

function items<T>(value: unknown, field: string, parse: (value: unknown) => T): T[] {
  if (!Array.isArray(value) || value.length > 366) throw new ShuttleAdminInputError(field);
  return value.map(parse);
}

function parseRow<T>(value: unknown, parse: (row: Record<string, unknown>, id: string) => T): T {
  const row = shuttleAdminObject(value);
  const id = shuttleAdminId(row.id, "rowId");
  try {
    return parse(row, id);
  } catch (error) {
    if (error instanceof ShuttleAdminInputError) throw new ShuttleAdminInputError(error.field, error.message, id);
    throw error;
  }
}

function distinct<T>(values: T[]): T[] {
  return [...new Set(values)];
}

function specialRouteDates(targets: ShuttleAdminRouteDate[]) {
  const pairs = new Map<string, ShuttleAdminRouteDate>();
  for (const { routeId, date } of targets) pairs.set(`${routeId}:${date}`, { routeId, date });
  return [...pairs.values()];
}

function timesForInput(value: unknown): string[] {
  return items(value, "times", item => {
    if (typeof item !== "string" || !timePattern.test(item)) throw new ShuttleAdminInputError("times", "출발 시각은 00:00부터 23:59까지 HH:mm으로 입력해 주세요.");
    return item;
  }).sort();
}

function dateForInput(value: unknown, field: string): string {
  if (!shuttleDate(value)) throw new ShuttleAdminInputError(field, "실제 존재하는 날짜를 선택해 주세요.");
  return value;
}

function originUrl(value: unknown): string {
  const text = shuttleAdminText(value, "sourceUrl", 2048);
  try {
    const url = new URL(text);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch { /* Invalid input is reported with the same field. */ }
  throw new ShuttleAdminInputError("sourceUrl", "HTTPS 원문 주소를 입력해 주세요.");
}

export function parseShuttleAdminDraft(input: unknown, draftOnly = false): ShuttleAdminDraft {
  const raw = shuttleAdminObject(input);
  const id = shuttleAdminId(raw.id);
  const name = draftOnly && raw.name === "" ? "" : shuttleAdminText(raw.name, "name", 100);
  if (raw.kind === "special") {
    return {
      id, name, kind: "special",
      ...(raw.nameEn ? { nameEn: shuttleAdminText(raw.nameEn, "nameEn", 120) } : {}),
      ...(raw.description ? { description: shuttleAdminText(raw.description, "description", 500) } : {}),
      sourceUrl: draftOnly && raw.sourceUrl === "" ? "" : originUrl(raw.sourceUrl),
      rows: items(raw.rows, "rows", value => parseRow(value, (row, id) => ({
          id, routeId: routeId(row.routeId),
          mode: single(row.mode, ["add", "replace", "suspend"], "mode"),
          dates: distinct(items(row.dates, "dates", value => dateForInput(value, "dates"))).sort(),
          times: timesForInput(row.times),
      }))),
    };
  }
  if (raw.kind === "regular") {
    return { id, name, kind: "regular", profiles: items(raw.profiles, "profiles", value => parseRow(value, (row, rowId) => ({
        id: rowId, routeId: routeId(row.routeId),
        origin: single(row.origin, ["campus", "hwarangdae", "seokgye", "byeollae"], "origin"),
        season: single(row.season, ["semester", "vacation"], "season"),
        dayGroup: single(row.dayGroup, ["mondayToThursday", "friday"], "dayGroup"),
        startDate: draftOnly && row.startDate === "" ? "" : dateForInput(row.startDate, "startDate"),
        endDate: draftOnly && row.endDate === "" ? "" : dateForInput(row.endDate, "endDate"),
        times: timesForInput(row.times),
        draftId: id,
    }))) };
  }
  throw new ShuttleAdminInputError("kind", "편집할 시간표 유형을 선택해 주세요.");
}

function localNoon(date: string) { return new Date(date + "T12:00:00+09:00"); }

function periodKey(period: ShuttleSpecialPeriod) { return period.noticeId ?? period.id; }

function pastId(id: string, today: string) {
  const suffix = createHash("sha256").update(id).digest("hex").slice(0, 12);
  return id.slice(0, 64) + "-past-" + today + "-" + suffix;
}

function coversRoute(period: ShuttleSpecialPeriod, route: string, date: string) {
  return (period.routes.includes(route) || period.routes.includes("all") || !period.routes.length)
    && isDateInSpecialPeriod(period, date);
}

function deltas(before: ShuttleAdminBase, after: ShuttleAdminCandidate, targets: { routeId: string; date: string; origin: ShuttleRegularProfile["origin"] }[], now: Date) {
  const today = shuttleKoreaDate(now);
  const minute = getKoreaDateTimeParts(now);
  const calculate = (buses: ShuttleBusSchedule[], calendar: ShuttleSpecialPeriods, target: typeof targets[number]): { times: string[]; unconfirmed?: boolean } => {
    const prepared = withOfficialShuttleOrigins(buses);
    const cal = shuttleCalendarForBuses(prepared, {
      ...calendar, serviceExceptions: calendar.serviceExceptions?.filter(item => item.routeId === target.routeId),
    });
    const state = getShuttleDayStatus({ dateString: target.date, specialPeriods: cal, holidays: before.holidays, now });
    if (state.operationStatus === "closed" || state.operationStatus === "unconfirmed") return { times: [], unconfirmed: state.operationStatus === "unconfirmed" };
    const key = getShuttleScheduleType(localNoon(target.date), cal);
    if (!key) return { times: [] };
    const bus = prepared.find(item => item.id === target.routeId);
    if (!bus) return { times: [] };
    const regular = regularShuttleTimes(bus, target.origin, key, target.date);
    if (target.origin !== legacyShuttleOrigins[target.routeId as ShuttleAdminRouteId]) return { times: state.operationStatus === "regular" ? regular : [] };
    if (state.serviceExceptions.length) return { times: getShuttleExceptionBuses([bus], state.serviceExceptions)[0].schedules[key] };
    return { times: applyShuttleSpecialPeriods({ buses: [bus], specialPeriods: cal, dateString: target.date }).buses[0].schedules[key] };
  };
  return [...new Map(targets.map(target => [[target.date, target.routeId, target.origin].join("/"), target])).values()]
    .sort((a, b) => a.date.localeCompare(b.date) || a.routeId.localeCompare(b.routeId))
    .map(target => {
      const next = calculate(after.buses, after.calendar, target);
      return { ...target, before: calculate(before.buses, before.calendar, target).times, after: next.times,
        ...(next.unconfirmed ? { unconfirmed: true } : {}),
        ...(target.date === today ? { elapsed: next.times.filter(time => {
          const [hour, min] = time.split(":").map(Number);
          return hour * 60 + min < minute.hour * 60 + minute.minute;
        }) } : {}) };
    });
}

export function validateCandidateDates(candidate: ShuttleAdminCandidate, holidays: PublicHolidaySnapshot, now: Date): ShuttleAdminIssue[] {
  const today = shuttleKoreaDate(now);
  const calendar = shuttleCalendarForBuses(candidate.buses, candidate.calendar);
  const issues: ShuttleAdminIssue[] = [];
  for (const date of distinct([...candidate.dates, ...(candidate.regularDates ?? [])])) {
    if (!shuttleDate(date) || date < today) issues.push({ code: "DATE_ELAPSED", date, message: date + " 적용일이 지났습니다. 다시 검토해 주세요." });
  }
  for (const date of candidate.dates) {
    if (!shuttleDate(date) || date < today) continue;
    const state = getShuttleDayStatus({ dateString: date, specialPeriods: calendar, holidays, now });
    if (state.operationStatus !== "regular" || !getShuttleScheduleType(localNoon(date), calendar)) {
      issues.push({ code: "DAY_INELIGIBLE", date, message: date + " 일반 특별운행을 적용할 수 없습니다. 공식 운행·공휴일 상태를 확인해 주세요." });
    }
  }
  return issues;
}

function specialDraft(base: ShuttleAdminBase, draft: Extract<ShuttleAdminDraft, {kind:"special"}>, now: Date, cancel: boolean): ShuttleAdminChange {
  const today = shuttleKoreaDate(now);
  const other = base.calendar.specialPeriods.filter(period => periodKey(period) !== draft.id);
  const prior = base.calendar.specialPeriods.filter(period => periodKey(period) === draft.id);
  const historical = prior.flatMap(period => {
    const applicableDates = period.applicableDates.filter(date => date < today);
    if (!applicableDates.length) return [];
    if (applicableDates.length === period.applicableDates.length) return [period];
    return [{ ...period, id: pastId(period.id, today), noticeId: periodKey(period), applicableDates,
      startDate: applicableDates[0], endDate: applicableDates.at(-1)! }];
  });
  const newPeriods: ShuttleSpecialPeriod[] = [];
  const dates = prior.flatMap(period => period.applicableDates.filter(date => date >= today));
  const issues: ShuttleAdminIssue[] = [];
  const seen = new Set<string>();
  const targets: { routeId: ShuttleAdminRouteId; date: string; origin: ShuttleRegularProfile["origin"] }[] = [];
  for (const period of prior) for (const routeId of shuttleAdminRouteIds.filter(id => period.routes.includes(id))) {
    for (const date of period.applicableDates.filter(date => date >= today)) targets.push({ routeId, date, origin: legacyShuttleOrigins[routeId] });
  }
  for (const row of cancel ? [] : draft.rows) {
    const pending = row.dates.filter(date => date >= today || !prior.some(period => period.id === row.id && period.applicableDates.includes(date) && period.routes.includes(row.routeId)));
    if (seen.has(row.id) || other.some(period => period.id === row.id)) issues.push({ code: "ROW_ID_CONFLICT", rowId: row.id, message: "다른 시간표가 같은 행 식별자를 사용합니다." });
    seen.add(row.id);
    if (!row.dates.length || (row.mode !== "suspend" && !row.times.length) || (row.mode === "suspend" && row.times.length) || new Set(row.times).size !== row.times.length) {
      issues.push({ code: "ROW_INCOMPLETE", rowId: row.id, message: "적용일과 출발편을 확인해 주세요. 운휴는 출발편을 비워 둡니다." });
    }
    for (const date of pending) {
      const key = row.routeId + "/" + date;
      if (seen.has(key) || other.some(period => coversRoute(period, row.routeId, date))) {
        issues.push({ code: "OVERLAPPING_SPECIAL", rowId: row.id, date, message: date + "에 같은 노선의 특별운행이 이미 있습니다." });
      }
      seen.add(key);
      const profiles = base.buses.find(bus => bus.id === row.routeId)?.regularProfiles ?? [];
      const profilesOnDay = profiles.filter(profile => profile.season === "vacation" && profile.startDate <= date && date <= profile.endDate);
      if (row.routeId === "shuttle-0" && date >= shuttleAdminWinter.startDate && date <= shuttleAdminWinter.endDate
        && (!profilesOnDay.some(profile => profile.origin === "campus") || !profilesOnDay.some(profile => profile.origin === "hwarangdae"))) {
        issues.push({ code: "AMBIGUOUS_ORIGIN", rowId: row.id, date, message: "이 기간의 화랑대 노선은 출발지별 정규 편성으로 관리합니다." });
      }
      dates.push(date);
      targets.push({ routeId: row.routeId, date, origin: legacyShuttleOrigins[row.routeId] });
    }
    if (!pending.length) continue;
    newPeriods.push({
      id: row.id, noticeId: draft.id, name: draft.name, ...(draft.nameEn ? { nameEn: draft.nameEn } : {}),
      description: draft.description ?? "", sourceUrl: draft.sourceUrl,
      startDate: pending[0], endDate: pending.at(-1)!, applicableDates: pending, routes: [row.routeId],
      ...(row.mode === "add" ? { type: "add", addedTimes: row.times } : {
        type: "replace", replacementSchedules: { [row.routeId]: row.mode === "suspend" ? [] : row.times },
      }),
    });
  }
  if (!dates.length) issues.push({ code: "NO_MUTABLE_DATES", message: "변경할 오늘 이후의 적용일이 없습니다." });
  const candidate: ShuttleAdminCandidate = {
    buses: base.buses,
    calendar: { ...base.calendar, specialPeriods: [...other, ...historical, ...newPeriods] },
    specialIds: distinct([...prior.map(period => period.id), ...historical.map(period => period.id), ...newPeriods.map(period => period.id)]),
    regularRouteIds: [],
    dates: distinct(dates).sort(),
    affectedRoutes: distinct(targets.map(target => target.routeId)),
    routeDates: specialRouteDates(targets),
  };
  const changes = deltas(base, candidate, targets, now);
  const withoutPrior = { ...candidate, calendar: { ...base.calendar, specialPeriods: other } };
  for (const row of cancel ? [] : draft.rows.filter(item => item.mode === "add")) {
    const rowTargets = targets.filter(item => item.routeId === row.routeId && row.dates.includes(item.date));
    for (const change of deltas({ ...base, calendar: withoutPrior.calendar }, withoutPrior, rowTargets, now)) {
      const duplicates = row.times.filter(time => change.before.includes(time));
      if (duplicates.length) issues.push({ code: "DUPLICATE_DEPARTURE", rowId: row.id, date: change.date, message: change.date + " 기존 출발편과 중복된 시각 " + duplicates.join(", ") });
    }
  }
  return { candidate, changes, historicalDates: distinct(historical.flatMap(period => period.applicableDates)).sort(),
    issues: [...issues, ...validateCandidateDates(candidate, base.holidays, now)] };
}

function sameProfile(left: ShuttleRegularProfile, right: ShuttleRegularProfile) {
  return left.routeId === right.routeId && left.origin === right.origin && left.season === right.season
    && left.dayGroup === right.dayGroup && left.startDate === right.startDate && left.endDate === right.endDate
    && left.times.join(",") === right.times.join(",");
}

function overlap(a: {startDate:string;endDate:string}, b: {startDate:string;endDate:string}) {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

function conflictingRegularSeason(profile: ShuttleRegularProfile, calendar: ShuttleSpecialPeriods, profiles: ShuttleRegularProfile[]) {
  const opposite = profile.season === "semester" ? [...calendar.vacationPeriods, shuttleAdminWinter] : calendar.semesterPeriods;
  return opposite.some(period => overlap(period, profile)) || profiles.some(other => other.season !== profile.season && overlap(other, profile));
}

function regularAxis({ routeId, origin, season, dayGroup }: ShuttleRegularRestoreScope) {
  return [routeId, origin, season, dayGroup].join("/");
}

const dayMs = 86_400_000;
const calendarTime = (date: string) => Date.parse(date + "T00:00:00Z");
const calendarDate = (time: number) => new Date(time).toISOString().slice(0, 10);
const offsetDate = (date: string, days: number) => calendarDate(calendarTime(date) + days * dayMs);

function regularProfileSegment(profile: ShuttleRegularProfile, startDate: string, endDate: string) {
  const suffix = createHash("sha256").update(JSON.stringify([profile.id, startDate, endDate])).digest("hex").slice(0, 12);
  return { ...profile, id: profile.id.slice(0, 64) + "-segment-" + suffix, draftId: profile.draftId ?? profile.id, startDate, endDate };
}

function changedRegularScopes(before: ShuttleRegularProfile[], after: ShuttleRegularProfile[], today: string) {
  const lanes = new Map<string, { before: ShuttleRegularProfile[]; after: ShuttleRegularProfile[] }>();
  for (const [side, profiles] of [["before", before], ["after", after]] as const) {
    for (const profile of profiles) {
      if (!shuttleDate(profile.startDate) || !shuttleDate(profile.endDate) || profile.endDate < today || profile.endDate < profile.startDate) continue;
      const axis = regularAxis(profile);
      const lane = lanes.get(axis) ?? { before: [], after: [] };
      lane[side].push(profile);
      lanes.set(axis, lane);
    }
  }
  const scopes: ShuttleRegularRestoreScope[] = [];
  for (const lane of lanes.values()) {
    const profiles = [...lane.before, ...lane.after];
    const { routeId, origin, season, dayGroup } = profiles[0];
    const boundaries = [...new Set(profiles.flatMap(profile => [
      calendarTime(profile.startDate < today ? today : profile.startDate), calendarTime(profile.endDate) + dayMs,
    ]))].sort((left, right) => left - right);
    for (let index = 0; index < boundaries.length - 1; index++) {
      const startDate = calendarDate(boundaries[index]), endDate = calendarDate(boundaries[index + 1] - dayMs);
      const timesAt = (entries: ShuttleRegularProfile[]) => entries
        .find(entry => entry.startDate <= startDate && startDate <= entry.endDate)?.times.join(",");
      if (timesAt(lane.before) === timesAt(lane.after)) continue;
      const last = scopes.at(-1);
      if (last && regularAxis(last) === regularAxis(profiles[0]) && calendarTime(last.endDate) + dayMs === boundaries[index]) last.endDate = endDate;
      else scopes.push({ routeId, origin, season, dayGroup, startDate, endDate });
    }
  }
  return scopes;
}

export function recoverRegularRestoreScopes(beforeBuses: ShuttleBusSchedule[], afterBuses: ShuttleBusSchedule[], routeIds: string[], publishedAt: string) {
  const published = new Date(publishedAt);
  if (!Number.isFinite(published.getTime())) return [];
  const before = withOfficialShuttleOrigins(beforeBuses).filter(bus => routeIds.includes(bus.id));
  const after = withOfficialShuttleOrigins(afterBuses).filter(bus => routeIds.includes(bus.id));
  for (const routeId of routeIds) {
    const prior = before.find(bus => bus.id === routeId), current = after.find(bus => bus.id === routeId);
    if (!prior || !current || regularScheduleKeys.some(key => prior.schedules[key].join(",") !== current.schedules[key].join(","))) return [];
  }
  return changedRegularScopes(before.flatMap(bus => bus.regularProfiles ?? []), after.flatMap(bus => bus.regularProfiles ?? []), shuttleKoreaDate(published));
}

function regularPreviewTargets(scopes: ShuttleRegularRestoreScope[], publishedSpecials?: ShuttleSpecialPeriod[]) {
  return scopes.flatMap(scope => {
    const dates = shuttleDateRange(scope.startDate, scope.endDate).filter(date => {
      const day = localNoon(date).getUTCDay();
      const matchesGroup = scope.dayGroup === "friday" ? day === 5 : day >= 1 && day <= 4;
      return matchesGroup || publishedSpecials && (date === scope.startDate || publishedSpecials.some(period => coversRoute(period, scope.routeId, date)));
    });
    if (publishedSpecials) dates.push(...[offsetDate(scope.startDate, -1), offsetDate(scope.startDate, 1)].filter(shuttleDate));
    return dates.map(date => ({ routeId: scope.routeId, origin: scope.origin, date }));
  });
}

function restoreRegularProfiles(current: ShuttleRegularProfile[], previous: ShuttleRegularProfile[], scopes: ShuttleRegularRestoreScope[]) {
  const outside = current.flatMap(profile => scopes.reduce<ShuttleRegularProfile[]>((pieces, scope) => pieces.flatMap(piece => {
    if (regularAxis(piece) !== regularAxis(scope) || !overlap(piece, scope)) return [piece];
    return [
      ...(piece.startDate < scope.startDate ? [regularProfileSegment(piece, piece.startDate, offsetDate(scope.startDate, -1))] : []),
      ...(piece.endDate > scope.endDate ? [regularProfileSegment(piece, offsetDate(scope.endDate, 1), piece.endDate)] : []),
    ];
  }), [profile]));
  const restored = previous.flatMap(profile => scopes.flatMap(scope => {
    if (regularAxis(profile) !== regularAxis(scope) || !overlap(profile, scope)) return [];
    const start = profile.startDate < scope.startDate ? scope.startDate : profile.startDate;
    const end = profile.endDate > scope.endDate ? scope.endDate : profile.endDate;
    return [regularProfileSegment(profile, start, end)];
  }));
  return { outside, restored };
}

function regularDraft(base: ShuttleAdminBase, draft: Extract<ShuttleAdminDraft, {kind:"regular"}>, now: Date): ShuttleAdminChange {
  const today = shuttleKoreaDate(now);
  const seeded = withOfficialShuttleOrigins(base.buses);
  const profiles = seeded.flatMap(bus => bus.regularProfiles ?? []);
  const previous = profiles.filter(profile => (profile.draftId ?? profile.id) === draft.id);
  const other = profiles.filter(profile => (profile.draftId ?? profile.id) !== draft.id);
  const incoming = draft.profiles.map(profile => {
    const old = previous.find(item => item.id === profile.id);
    return old && sameProfile(old, profile) ? old : { ...profile, draftId: draft.id, name: draft.name };
  });
  const requestedDates: string[] = [];
  const issues: ShuttleAdminIssue[] = [];
  const retained: ShuttleRegularProfile[] = [];
  for (const old of previous) {
    const edited = incoming.find(profile => profile.id === old.id);
    if (edited && sameProfile(edited, old)) continue;
    const effective = edited && edited.startDate > today ? edited.startDate : today;
    if (old.startDate >= effective) continue;
    const endDate = old.endDate < effective ? old.endDate : offsetDate(effective, -1);
    retained.push(!edited && endDate === old.endDate ? old : regularProfileSegment(old, old.startDate, endDate));
  }
  for (const profile of incoming) {
    const prior = previous.find(item => item.id === profile.id);
    const changed = !prior || !sameProfile(profile, prior);
    if (changed) requestedDates.push(profile.startDate);
    const dayCount = (Date.parse(profile.endDate) - Date.parse(profile.startDate)) / 86_400_000;
    const compared = [...other, ...incoming.filter(item => item !== profile), ...retained];
    const conflicts = compared.some(item => item.id === profile.id || regularAxis(item) === regularAxis(profile) && overlap(item, profile));
    if (conflicts || conflictingRegularSeason(profile, base.calendar, compared)) issues.push({ code: "OVERLAPPING_REGULAR", rowId: profile.id, message: "적용 기간이 기존 요일별 편성 또는 다른 운행 시즌과 겹칩니다." });
    if (!shuttleRegularOriginAllowed(profile) || dayCount < 0 || dayCount >= 366 || new Set(profile.times).size !== profile.times.length) {
      issues.push({ code: "INVALID_PROFILE", rowId: profile.id, message: "출발지, 1년 이내 적용 기간, 중복 시각을 확인해 주세요." });
    }
  }
  if (!draft.profiles.length) issues.push({ code: "EMPTY_PROFILES", message: "정규 편성을 한 건 이상 입력해 주세요." });
  const regularScopes = changedRegularScopes(previous, [...retained, ...incoming], today);
  const affectedRoutes = distinct(regularScopes.map(scope => scope.routeId));
  const buses = base.buses.map(bus => affectedRoutes.some(id => id === bus.id) ? { ...bus,
    regularProfiles: [...other, ...retained, ...incoming].filter(profile => profile.routeId === bus.id),
  } : bus);
  const regularDates = distinct([...requestedDates, ...regularScopes.map(scope => scope.startDate)]);
  const candidate: ShuttleAdminCandidate = { buses, calendar: base.calendar, specialIds: [], regularRouteIds: affectedRoutes, dates: [], affectedRoutes, regularDates, routeDates: [], regularScopes };
  const targets = issues.some(issue => issue.code === "INVALID_PROFILE") ? [] : regularPreviewTargets(regularScopes, base.calendar.specialPeriods);
  return { candidate, changes: deltas(base, candidate, targets, now), issues: [...issues, ...validateCandidateDates(candidate, base.holidays, now)] };
}

export function buildShuttleAdminChange(base: ShuttleAdminBase, draft: ShuttleAdminDraft, now: Date, cancel = false): ShuttleAdminChange {
  return draft.kind === "special" ? specialDraft(base, draft, now, cancel) : regularDraft(base, draft, now);
}

export function shuttleActiveDrafts(buses: ShuttleBusSchedule[], calendar: ShuttleSpecialPeriods, now: Date, includeEnded = false): ShuttleAdminDraft[] {
  const today = shuttleKoreaDate(now);
  const drafts = new Map<string, ShuttleAdminDraft>();
  for (const period of calendar.specialPeriods) {
    if (period.daytimeIntervals || period.additionalServices?.length || period.routes.length !== 1 || !period.applicableDates.length) continue;
    const route = period.routes[0] as ShuttleAdminRouteId;
    if (!shuttleAdminRouteIds.includes(route)) continue;
    const mode = isReplacementSpecialPeriod(period) ? "replace" : "add";
    const times = mode === "replace" ? period.replacementSchedules?.[route] : period.addedTimes;
    if (!Array.isArray(times)) continue;
    const id = periodKey(period);
    const existing = drafts.get(id);
    if (period.endDate < today && (!includeEnded || calendar.specialPeriods.some(other => periodKey(other) === id && other.endDate >= today))) continue;
    const row: ShuttleSpecialDraftRow = {
      id: period.id, routeId: route, dates: period.applicableDates, mode: mode === "replace" && !times.length ? "suspend" : mode, times,
    };
    if (existing?.kind === "special") existing.rows.push(row);
    else drafts.set(id, { id, kind: "special", name: period.name, nameEn: period.nameEn, description: period.description, sourceUrl: period.sourceUrl ?? "", rows: [row] });
  }
  for (const profile of withOfficialShuttleOrigins(buses).flatMap(bus => bus.regularProfiles ?? [])) {
    const id = profile.draftId ?? profile.id;
    if (profile.endDate < today && (!includeEnded || buses.some(bus => bus.regularProfiles?.some(other => (other.draftId ?? other.id) === id && other.endDate >= today)))) continue;
    const current = drafts.get(id);
    if (current?.kind === "regular") current.profiles.push(profile);
    else drafts.set(id, { id, kind: "regular", name: profile.name ?? (profile.season === "vacation" ? "방학 정규 시간표" : "학기 정규 시간표"), profiles: [profile] });
  }
  return [...drafts.values()];
}

export function restoreShuttleAdminChange(base: ShuttleAdminBase, previous: {
  previousBuses: ShuttleBusSchedule[]; previousCalendar: ShuttleSpecialPeriods; specialIds: string[]; regularRouteIds: string[];
  regularScopes?: ShuttleRegularRestoreScope[];
}, now: Date, includeRegular: boolean): ShuttleAdminChange {
  const today = shuttleKoreaDate(now);
  const scope = new Set(previous.specialIds);
  const recordedScopes = includeRegular ? previous.regularScopes ?? [] : [];
  const regularScopes = recordedScopes.filter(scope => scope.endDate >= today).map(scope => ({
    ...scope, startDate: scope.startDate < today ? today : scope.startDate,
  }));
  const regularRouteIds = distinct(regularScopes.map(scope => scope.routeId));
  const currentPeriods = base.calendar.specialPeriods.filter(period => scope.has(period.id));
  const past = currentPeriods.flatMap(period => {
    const dates = period.applicableDates.filter(date => date < today);
    if (!dates.length) return [];
    if (dates.length === period.applicableDates.length) return [period];
    return [{ ...period, id: pastId(period.id, today), noticeId: periodKey(period), startDate: dates[0], endDate: dates.at(-1)!, applicableDates: dates }];
  });
  const restored = previous.previousCalendar.specialPeriods.filter(period => scope.has(period.id)).flatMap(period => {
    const dates = period.applicableDates.filter(date => date >= today);
    return dates.length ? [{ ...period, startDate: dates[0], endDate: dates.at(-1)!, applicableDates: dates }] : [];
  });
  const unmodified = base.calendar.specialPeriods.filter(period => !scope.has(period.id));
  const targets: { routeId: string; date: string; origin: ShuttleRegularProfile["origin"] }[] = [...currentPeriods, ...restored].flatMap(period => shuttleAdminRouteIds
    .filter(routeId => period.routes.includes(routeId))
    .flatMap(routeId => period.applicableDates.filter(date => date >= today).map(date => ({ date, routeId, origin: legacyShuttleOrigins[routeId] }))));
  const dates = distinct(targets.map(target => target.date)).sort();
  const prepared = withOfficialShuttleOrigins(base.buses);
  const priorBuses = withOfficialShuttleOrigins(previous.previousBuses);
  const restoredProfiles: ShuttleRegularProfile[] = [];
  const buses = base.buses.map(bus => {
    const scopes = regularScopes.filter(scope => scope.routeId === bus.id);
    if (!scopes.length) return bus;
    const current = prepared.find(item => item.id === bus.id)?.regularProfiles ?? [];
    const prior = priorBuses.find(item => item.id === bus.id)?.regularProfiles ?? [];
    const { outside, restored } = restoreRegularProfiles(current, prior, scopes);
    restoredProfiles.push(...restored);
    return { ...bus, regularProfiles: [...outside, ...restored] };
  });
  const routeDates = specialRouteDates(targets);
  targets.push(...regularPreviewTargets(regularScopes));
  const candidate: ShuttleAdminCandidate = {
    buses, calendar: { ...base.calendar, specialPeriods: [...unmodified, ...past, ...restored] },
    specialIds: distinct([...scope, ...past.map(period => period.id)]), regularRouteIds, dates,
    affectedRoutes: distinct([...targets.map(target => target.routeId), ...regularRouteIds]),
    regularDates: distinct(regularScopes.map(scope => scope.startDate)), routeDates, regularScopes,
  };
  const issues = validateCandidateDates(candidate, base.holidays, now);
  if (includeRegular && previous.regularRouteIds.length && !recordedScopes.length) {
    issues.push({ code: "RESTORE_SCOPE_UNAVAILABLE", message: "이 이력에 정규 편성의 출발지·요일·적용 범위가 없어 정규표를 복원할 수 없습니다." });
  }
  const profiles = withOfficialShuttleOrigins(buses).flatMap(bus => bus.regularProfiles ?? []);
  for (const profile of restoredProfiles) {
    if (conflictingRegularSeason(profile, base.calendar, profiles)) {
      issues.push({ code: "OVERLAPPING_REGULAR", rowId: profile.draftId, date: profile.startDate, message: "복원 기간이 기존의 다른 운행 시즌과 겹칩니다." });
    }
  }
  for (const period of restored) for (const route of period.routes) for (const date of period.applicableDates) {
    if (unmodified.some(other => coversRoute(other, route, date))) issues.push({ code: "OVERLAPPING_SPECIAL", date, message: date + "의 기존 특별운행과 복원 대상이 겹칩니다." });
  }
  if (!dates.length && !regularRouteIds.length) issues.push({ code: "NO_MUTABLE_DATES", message: "현재나 미래의 복원 대상이 없습니다." });
  return { candidate, changes: deltas(base, candidate, targets, now), issues,
    historicalDates: distinct(past.flatMap(period => period.applicableDates)).sort() };
}
