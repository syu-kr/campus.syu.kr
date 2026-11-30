import { describe, expect, it } from "vitest";
import buses from "../public/data/shuttle-bus-schedule.json";
import calendar from "../public/data/shuttle-special-periods.json";
import type { ShuttleBusSchedule, ShuttleSpecialPeriods } from "../types/transit";
import type { ShuttleAdminDraft } from "../types/shuttle-admin";
import { buildShuttleAdminChange, parseShuttleAdminDraft, recoverRegularRestoreScopes, restoreShuttleAdminChange, shuttleActiveDrafts, validateCandidateDates } from "./shuttle-admin";
import { projectLegacyShuttleBuses, regularShuttleTimes, shuttleCalendarForBuses } from "./shuttle-regular";

const now = new Date("2026-12-08T11:00:00+09:00");
const base = () => ({
  buses: structuredClone(buses) as ShuttleBusSchedule[],
  calendar: structuredClone(calendar) as ShuttleSpecialPeriods,
  holidays: { schemaVersion: 1 as const, sourceUrl: "https://www.data.go.kr/data/15012690/openapi.do",
    lastSuccessAt: now.toISOString(), years: [2026, 2027], holidays: [] },
});

const draft: Extract<ShuttleAdminDraft, { kind: "special" }> = {
  kind: "special", id: "verified-final-fall-2026", name: "기말고사 연장 운행",
  sourceUrl: "https://www.syu.ac.kr/school-life/school-bus/",
  rows: [{ id: "verified-final-fall-2026", routeId: "shuttle-1", dates: ["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-14"], mode: "add", times: ["18:40", "19:00", "19:15"] }],
};

describe("date-scoped special schedule publication", () => {
  it("keeps existing added departures while amending the same notice and rejects actual duplicates", () => {
    const update = buildShuttleAdminChange(base(), draft, now);
    expect(update.issues).toEqual([]);
    expect(update.changes[0]).toMatchObject({ date: "2026-12-08", before: expect.arrayContaining(["18:40", "19:00"]), after: expect.arrayContaining(["18:40", "19:00", "19:15"]) });
    const duplicates = buildShuttleAdminChange(base(), { ...draft, rows: [{ ...draft.rows[0], times: ["18:15"] }] }, now);
    expect(duplicates.issues).toContainEqual(expect.objectContaining({ code: "DUPLICATE_DEPARTURE", date: "2026-12-08", rowId: draft.id }));
  });

  it("rejects an entire queued change after KST midnight and preserves historical departures during cancellation and restore", () => {
    const beforeMidnight = new Date("2026-12-08T23:59:59+09:00");
    const midnight = new Date("2026-12-09T00:00:00+09:00");
    const original = base();
    const queued = buildShuttleAdminChange(original, draft, beforeMidnight);
    expect(queued.issues).toEqual([]);
    expect(validateCandidateDates(queued.candidate, original.holidays, midnight)).toEqual([
      expect.objectContaining({ code: "DATE_ELAPSED", date: "2026-12-08" }),
    ]);
    const cancel = buildShuttleAdminChange(original, draft, midnight, true);
    expect(cancel.issues).toEqual([]);
    expect(cancel.historicalDates).toEqual(["2026-12-08"]);
    expect(cancel.candidate.calendar.specialPeriods.filter(period => (period.noticeId ?? period.id) === draft.id)).toEqual([
      expect.objectContaining({ applicableDates: ["2026-12-08"], addedTimes: ["18:40", "19:00"] }),
    ]);
    const restored = restoreShuttleAdminChange({ ...original, calendar: cancel.candidate.calendar }, {
      previousBuses: original.buses, previousCalendar: original.calendar, specialIds: cancel.candidate.specialIds, regularRouteIds: [],
    }, midnight, false);
    expect(restored.issues).toEqual([]);
    expect(restored.candidate.calendar.specialPeriods.filter(period => (period.noticeId ?? period.id) === draft.id).flatMap(period => period.applicableDates)).toEqual(draft.rows[0].dates);
    expect(restored.candidate.calendar.specialPeriods).toContainEqual(original.calendar.specialPeriods.find(period => period.id === "essay-exam-2026-11-23"));
  });

  it("points to the exact row for invalid dates and times, and blocks weekend and holiday publication", () => {
    for (const row of [{ ...draft.rows[0], dates: ["2026-02-30"] }, { ...draft.rows[0], times: ["24:00"] }]) {
      expect(() => parseShuttleAdminDraft({ ...draft, rows: [row] })).toThrow(expect.objectContaining({ rowId: row.id }));
    }
    const original = base();
    const changed = buildShuttleAdminChange({
      ...original, holidays: { ...original.holidays, holidays: [{ date: "2026-12-11", names: ["테스트 공휴일"] }] },
    }, { ...draft, rows: [{ ...draft.rows[0], dates: ["2026-12-11", "2026-12-12"] }] }, now);
    expect(changed.issues).toEqual(expect.arrayContaining(["2026-12-11", "2026-12-12"].map(date => expect.objectContaining({ code: "DAY_INELIGIBLE", date }))));
  });
});

it("edits one winter or semester origin and weekday group without changing its paired origin", () => {
  const original = base();
  for (const [routeId, origin, season, startDate, endDate] of [
    ["shuttle-0", "campus", "vacation", "2026-12-17", "2027-01-12"],
    ["shuttle-2", "byeollae", "semester", "2026-12-09", "2026-12-14"],
  ] as const) {
    const bus = original.buses.find(item => item.id === routeId)!;
    const profile = bus.regularProfiles!.find(item => item.origin === origin && item.dayGroup === "mondayToThursday")!;
    const profiles = bus.regularProfiles!.map(item => item.id === profile.id ? { ...item, startDate, endDate, times: ["09:03"] } : item);
    const update = buildShuttleAdminChange(original, { id: profile.draftId!, kind: "regular", name: "정규 편성", profiles }, now);
    expect(update.issues).toEqual([]);
    const updated = update.candidate.buses.find(item => item.id === routeId)!;
    const key = season === "vacation" ? "mondayToThursdayVacation" : "mondayToThursday";
    expect(regularShuttleTimes(updated, origin, key, startDate)).toEqual(["09:03"]);
    const projected = projectLegacyShuttleBuses([updated], shuttleCalendarForBuses([updated], original.calendar), startDate, false, true)[0];
    const unchanged = projectLegacyShuttleBuses([bus], shuttleCalendarForBuses([bus], original.calendar), startDate, false, true)[0];
    expect(projected.schedules).toEqual(unchanged.schedules);
    expect(projected).not.toHaveProperty("regularProfiles");
  }
});

it("preserves a published future profile until its replacement takes effect", () => {
  const original = base();
  const bus = original.buses.find(item => item.id === "shuttle-0")!;
  const profile = bus.regularProfiles!.find(item => item.origin === "hwarangdae" && item.dayGroup === "mondayToThursday")!;
  const friday = bus.regularProfiles!.find(item => item.origin === "hwarangdae" && item.dayGroup === "friday")!;
  original.calendar.specialPeriods.push({
    id: "test-winter-replacement", name: "동계 특별운행", description: "시험용 특별운행", type: "replace",
    routes: [bus.id], replacementSchedules: { [bus.id]: ["16:30"] }, startDate: "2026-12-21",
    endDate: "2026-12-25", applicableDates: ["2026-12-21", "2026-12-25"],
  });
  delete profile.draftId;
  const revised = buildShuttleAdminChange(original, {
    kind: "regular", id: profile.id, name: "동계 변경",
    profiles: [{ ...profile, startDate: "2026-12-17", times: ["09:03"] }],
  }, now);

  expect(revised.issues).toEqual([]);
  const revisedBus = revised.candidate.buses.find(item => item.id === bus.id)!;
  for (const date of ["2026-12-15", "2026-12-16"]) {
    expect(regularShuttleTimes(revisedBus, "hwarangdae", "mondayToThursdayVacation", date)).toEqual(profile.times);
  }
  expect(regularShuttleTimes(revisedBus, "hwarangdae", "mondayToThursdayVacation", "2026-12-17")).toEqual(["09:03"]);
  expect(revisedBus.regularProfiles).toContainEqual(expect.objectContaining({ draftId: profile.id, startDate: "2026-12-15", endDate: "2026-12-16" }));
  expect(revised.changes).toEqual(expect.arrayContaining([
    expect.objectContaining({ date: "2026-12-16", before: profile.times, after: profile.times }),
    expect.objectContaining({ date: "2026-12-17", before: profile.times, after: ["09:03"] }),
    expect.objectContaining({ date: "2026-12-18", before: friday.times, after: friday.times }),
    ...["2026-12-21", "2026-12-25"].map(date => expect.objectContaining({ date, before: ["16:30"], after: ["16:30"] })),
  ]));
  expect(revised.candidate.regularDates).toEqual(["2026-12-17"]);
  expect(revised.candidate.regularScopes).toEqual([{
    routeId: "shuttle-0", origin: "hwarangdae", season: "vacation", dayGroup: "mondayToThursday",
    startDate: "2026-12-17", endDate: profile.endDate,
  }]);
});

it("restores only the selected publication's future interval and preserves later edits", () => {
  const original = base();
  const draftId = "official-fall-2026-byeollae";
  const originalDraft = shuttleActiveDrafts(original.buses, original.calendar, now)
    .find((item): item is Extract<ShuttleAdminDraft, {kind: "regular"}> => item.kind === "regular" && item.id === draftId)!;
  const originalStation = originalDraft.profiles.find(item => item.origin === "byeollae" && item.dayGroup === "mondayToThursday")!;
  const first = buildShuttleAdminChange(original, {
    ...originalDraft, profiles: originalDraft.profiles.map(item => item.id === originalStation.id
      ? { ...item, startDate: "2026-12-10", times: ["09:03"] } : item),
  }, now);
  expect(first.issues).toEqual([]);

  const firstBase = { ...original, buses: first.candidate.buses };
  const latest = shuttleActiveDrafts(firstBase.buses, firstBase.calendar, now)
    .find((item): item is Extract<ShuttleAdminDraft, {kind: "regular"}> => item.kind === "regular" && item.id === draftId)!;
  const second = buildShuttleAdminChange(firstBase, {
    ...latest,
    profiles: latest.profiles.map(item => {
      if (item.origin === "campus" && item.dayGroup === "friday") return { ...item, startDate: "2026-12-11", times: ["10:01"] };
      if (item.origin === "byeollae" && item.endDate === "2026-12-09") return { ...item, startDate: "2026-12-09", times: ["10:02"] };
      return item;
    }),
  }, now);
  expect(second.issues).toEqual([]);

  const current = { ...original, buses: second.candidate.buses };
  const history = {
    previousBuses: original.buses, previousCalendar: original.calendar, specialIds: [],
    regularRouteIds: first.candidate.regularRouteIds, regularScopes: first.candidate.regularScopes,
  };
  const restored = restoreShuttleAdminChange(current, history, new Date("2026-12-11T00:00:00+09:00"), true);
  expect(restored.issues).toEqual([]);
  const restoredBus = restored.candidate.buses.find(item => item.id === "shuttle-2")!;
  expect(regularShuttleTimes(restoredBus, "campus", "friday", "2026-12-11")).toEqual(["10:01"]);
  expect(regularShuttleTimes(restoredBus, "byeollae", "mondayToThursday", "2026-12-09")).toEqual(["10:02"]);
  expect(regularShuttleTimes(restoredBus, "byeollae", "mondayToThursday", "2026-12-10")).toEqual(["09:03"]);
  expect(regularShuttleTimes(restoredBus, "byeollae", "mondayToThursday", "2026-12-14")).toEqual(originalStation.times);
  expect(restored.changes).toEqual([expect.objectContaining({ origin: "byeollae", date: "2026-12-14" })]);

  const unscoped = restoreShuttleAdminChange(current, { ...history, regularScopes: undefined }, now, true);
  expect(unscoped.candidate.buses).toEqual(current.buses);
  expect(unscoped.issues).toContainEqual(expect.objectContaining({ code: "RESTORE_SCOPE_UNAVAILABLE" }));
});

it("declines to derive a legacy restore scope when a raw timetable changed alongside profiles", () => {
  const original = base();
  const after = base();
  const affected = after.buses.find(item => item.id === "shuttle-2")!;
  affected.schedules.friday = ["10:01"];
  affected.regularProfiles!.find(item => item.origin === "byeollae")!.times = ["09:03"];
  expect(recoverRegularRestoreScopes(original.buses, after.buses, [affected.id], now.toISOString())).toEqual([]);
});

it("rejects restoring a seasonal interval that would change a later timetable on another route", () => {
  const original = base();
  const period = { startDate: "2027-01-18", endDate: "2027-01-21", origin: "campus", dayGroup: "mondayToThursday" } as const;
  const scope = { ...period, routeId: "shuttle-2", season: "vacation" } as const;
  const previousBuses = original.buses.map(bus => bus.id === scope.routeId
    ? { ...bus, regularProfiles: [...bus.regularProfiles ?? [], { ...scope, id: "earlier-vacation", times: ["08:00"] }] } : bus);
  const currentBuses = original.buses.map(bus => bus.id === "shuttle-1"
    ? { ...bus, regularProfiles: [...bus.regularProfiles ?? [], { ...period, id: "later-semester", routeId: "shuttle-1" as const, season: "semester" as const, times: ["09:00"] }] } : bus);
  const restored = restoreShuttleAdminChange({ ...original, buses: currentBuses }, {
    previousBuses, previousCalendar: original.calendar, specialIds: [], regularRouteIds: [scope.routeId], regularScopes: [scope],
  }, now, true);
  expect(restored.issues).toContainEqual(expect.objectContaining({ code: "OVERLAPPING_REGULAR", date: period.startDate }));
});
