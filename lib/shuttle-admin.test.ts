import { describe, expect, it } from "vitest";
import buses from "../public/data/shuttle-bus-schedule.json";
import calendar from "../public/data/shuttle-special-periods.json";
import type { ShuttleBusSchedule, ShuttleSpecialPeriods } from "../types/transit";
import type { ShuttleAdminDraft } from "../types/shuttle-admin";
import { buildShuttleAdminChange, parseShuttleAdminDraft, recoverRegularRestoreScopes, restoreShuttleAdminChange, shuttleActiveDrafts, validateCandidateDates, validateRegularPublication } from "./shuttle-admin";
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
  expect(restored.changes.filter(change => change.before.join(",") !== change.after.join(",")))
    .toEqual([expect.objectContaining({ origin: "byeollae", date: "2026-12-14" })]);
  expect(restored.changes.map(change => change.date)).toEqual(expect.arrayContaining(["2026-12-10", "2026-12-11", "2026-12-14", "2026-12-15"]));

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

const fallLegacy: Extract<ShuttleAdminDraft, { kind: "regular" }> = {
  kind: "regular", id: "test-hwarangdae-fall", name: "화랑대 학기 정규 시간표",
  profiles: [{
    id: "hwarangdae-fall-weekdays", routeId: "shuttle-0", origin: "hwarangdae", season: "semester",
    dayGroup: "mondayToThursday", startDate: "2026-12-08", endDate: "2026-12-10", times: ["08:11"],
  }],
};

it("keeps the legacy baseline in the next official term whether its dates are published before or after the edit", () => {
  const original = base();
  const nextTerm = {
    id: "spring-2027-test", name: "확인된 다음 학기", scheduleType: "semester" as const,
    startDate: "2027-03-02", endDate: "2027-06-14",
  };
  const withNextTerm = {
    ...original, calendar: { ...original.calendar, semesterPeriods: [...original.calendar.semesterPeriods, nextTerm] },
  };
  const baseline = original.buses[0].schedules.mondayToThursday;
  expect(baseline).toHaveLength(29);
  for (const source of [original, withNextTerm]) {
    const update = buildShuttleAdminChange(source, fallLegacy, now);
    expect(update.issues).toEqual([]);
    const published = update.candidate.buses;
    const calendar = shuttleCalendarForBuses(published, withNextTerm.calendar);
    expect(projectLegacyShuttleBuses(published, calendar, "2026-12-08", false, true)[0].schedules.mondayToThursday)
      .toEqual(["08:11"]);
    expect(projectLegacyShuttleBuses(published, calendar, nextTerm.startDate, false, true)[0].schedules.mondayToThursday)
      .toEqual(baseline);
  }
  const beforeSpring = buildShuttleAdminChange(original, fallLegacy, now).candidate.buses;
  const springEdit = buildShuttleAdminChange({ ...withNextTerm, buses: beforeSpring }, {
    ...fallLegacy, id: "spring-edit", profiles: [{ ...fallLegacy.profiles[0], id: "spring-weekdays",
      startDate: "2027-03-03", endDate: "2027-03-04", times: ["09:33"] }],
  }, now);
  expect(springEdit.issues).toEqual([]);
  const springBuses = springEdit.candidate.buses;
  const springCalendar = shuttleCalendarForBuses(springBuses, withNextTerm.calendar);
  for (const [date, times] of [["2027-03-02", baseline], ["2027-03-03", ["09:33"]], ["2027-03-08", baseline]] as const) {
    expect(projectLegacyShuttleBuses(springBuses, springCalendar, date, false, true)[0].schedules.mondayToThursday)
      .toEqual(times);
  }
});

it("can extend a dated edit through preserved legacy departures and still protects separately edited departures", () => {
  const original = base();
  const first = buildShuttleAdminChange(original, fallLegacy, now);
  expect(first.issues).toEqual([]);
  const current = { ...original, buses: first.candidate.buses };
  const edited = {
    ...fallLegacy, profiles: [{ ...fallLegacy.profiles[0], startDate: "2026-12-09", endDate: "2026-12-14", times: ["09:33"] }],
  };
  const extended = buildShuttleAdminChange(current, edited, now);
  expect(extended.issues).toEqual([]);
  const updatedBus = extended.candidate.buses.find(bus => bus.id === "shuttle-0")!;
  expect(regularShuttleTimes(updatedBus, "hwarangdae", "mondayToThursday", "2026-12-08")).toEqual(["08:11"]);
  expect(regularShuttleTimes(updatedBus, "hwarangdae", "mondayToThursday", "2026-12-14")).toEqual(["09:33"]);
  expect(extended.candidate.regularScopes).toEqual([expect.objectContaining({ startDate: "2026-12-09", endDate: "2026-12-14" })]);
  expect(extended.changes).toContainEqual(expect.objectContaining({ date: "2026-12-14", before: original.buses[0].schedules.mondayToThursday, after: ["09:33"] }));

  const separateEdit = structuredClone(current);
  const baseline = separateEdit.buses[0].regularProfiles!.find(profile => profile.name === "기존 정규 시간표")!;
  baseline.times = ["10:01"];
  expect(buildShuttleAdminChange(separateEdit, edited, now).issues)
    .toContainEqual(expect.objectContaining({ code: "OVERLAPPING_REGULAR" }));
});

it("extends an already-started regular profile and expires only after its first changed weekday", () => {
  const original = base();
  const draft: Extract<ShuttleAdminDraft, { kind: "regular" }> = {
    kind: "regular", id: "active-extension", name: "정규표 적용기간 연장",
    profiles: [{ id: "active-extension-profile", routeId: "shuttle-0", origin: "hwarangdae",
      season: "semester", dayGroup: "mondayToThursday", startDate: "2026-12-08", endDate: "2026-12-10", times: ["08:11"] }],
  };
  const initial = buildShuttleAdminChange(original, draft, new Date("2026-12-08T10:00:00+09:00"));
  expect(initial.issues).toEqual([]);
  const active = { ...original, buses: initial.candidate.buses };
  const nextDay = new Date("2026-12-09T10:00:00+09:00");
  const profile = { ...draft.profiles[0], endDate: "2026-12-14" };
  const extended = buildShuttleAdminChange(active, { ...draft, profiles: [profile] }, nextDay);

  expect(extended.issues).toEqual([]);
  expect(extended.candidate.regularDates).toEqual(["2026-12-14"]);
  expect(extended.candidate.regularScopes).toEqual([expect.objectContaining({ startDate: "2026-12-11", endDate: "2026-12-14" })]);
  expect(regularShuttleTimes(extended.candidate.buses[0], "hwarangdae", "mondayToThursday", "2026-12-08")).toEqual(profile.times);
  expect(regularShuttleTimes(extended.candidate.buses[0], "hwarangdae", "mondayToThursday", "2026-12-14")).toEqual(profile.times);
  expect(validateRegularPublication(active, extended.candidate, new Date("2026-12-13T10:00:00+09:00"))).toEqual([]);
  expect(validateRegularPublication(active, extended.candidate, new Date("2026-12-15T10:00:00+09:00")))
    .toContainEqual(expect.objectContaining({ code: "DATE_ELAPSED", date: "2026-12-14" }));

  const changedPast = buildShuttleAdminChange(active, { ...draft, profiles: [{ ...profile, times: ["09:33"] }] }, nextDay);
  expect(changedPast.issues).toContainEqual(expect.objectContaining({ code: "DATE_ELAPSED", date: "2026-12-08" }));
  const newPast = buildShuttleAdminChange(original, draft, nextDay);
  expect(newPast.issues).toContainEqual(expect.objectContaining({ code: "DATE_ELAPSED", date: "2026-12-08" }));
});

it("drops expired weekdayless regular restore scopes while retaining mutable special dates", () => {
  const fixture = base();
  const original = { ...fixture, calendar: { ...fixture.calendar, specialPeriods: [] } };
  const dec8 = now;
  const fri = new Date("2026-12-11T10:00:00+09:00");
  const regular: ShuttleAdminDraft = {
    kind: "regular", id: "expired-restore", name: "종료된 정규표",
    profiles: [{ id: "expired-restore-profile", routeId: "shuttle-1", origin: "campus",
      season: "semester", dayGroup: "mondayToThursday", startDate: "2026-12-08", endDate: "2026-12-13", times: ["08:11"] }],
  };
  const published = buildShuttleAdminChange(original, regular, dec8);
  expect(published.issues).toEqual([]);
  const active = { ...original, buses: published.candidate.buses };
  const history = {
    previousBuses: original.buses, previousCalendar: original.calendar, specialIds: [],
    regularRouteIds: published.candidate.regularRouteIds, regularScopes: published.candidate.regularScopes,
  };
  const expired = restoreShuttleAdminChange(active, history, fri, true);
  expect(expired.issues).toContainEqual(expect.objectContaining({ code: "NO_MUTABLE_DATES" }));
  expect(expired.candidate.buses).toEqual(active.buses);
  expect(expired.candidate.regularScopes).toEqual([]);
  expect(expired.candidate.regularDates).toEqual([]);

  const special: ShuttleAdminDraft = { kind: "special", id: "future-special", name: "남은 특별운행", sourceUrl: "https://www.syu.ac.kr/school-life/school-bus/",
    rows: [{ id: "future-special-row", routeId: "shuttle-1", dates: ["2026-12-14"], mode: "add", times: ["23:01"] }] };
  const publishedSpecial = buildShuttleAdminChange(active, special, dec8);
  expect(publishedSpecial.issues).toEqual([]);
  const mixed = restoreShuttleAdminChange({
    ...active, calendar: publishedSpecial.candidate.calendar, holidays: { ...active.holidays, lastSuccessAt: fri.toISOString() },
  }, { ...history, specialIds: publishedSpecial.candidate.specialIds }, fri, true);
  expect(mixed.issues).toEqual([]);
  expect(mixed.candidate.regularScopes).toEqual([]);
  expect(mixed.candidate.buses).toEqual(active.buses);
  expect(mixed.candidate.dates).toEqual(["2026-12-14"]);
});

it("keeps the confirmed legacy timetable on both sides of an edit and restores only its remaining dates", () => {
  const original = base();
  const previousBus = original.buses.find(bus => bus.id === "shuttle-0")!;
  const times = previousBus.schedules.mondayToThursday;
  expect(times).toHaveLength(29);
  const update = buildShuttleAdminChange(original, fallLegacy, now);
  expect(update.issues).toEqual([]);
  const updatedBus = update.candidate.buses.find(bus => bus.id === "shuttle-0")!;
  expect(regularShuttleTimes(updatedBus, "hwarangdae", "mondayToThursday", "2026-12-07")).toEqual(times);
  expect(regularShuttleTimes(updatedBus, "hwarangdae", "mondayToThursday", "2026-12-08")).toEqual(["08:11"]);
  expect(regularShuttleTimes(updatedBus, "hwarangdae", "mondayToThursday", "2026-12-14")).toEqual(times);
  expect(regularShuttleTimes(updatedBus, "hwarangdae", "mondayToThursday", "2026-12-15")).toEqual([]);
  expect(regularShuttleTimes(updatedBus, "hwarangdae", "friday", "2026-12-11")).toEqual(previousBus.schedules.friday);
  expect(regularShuttleTimes(updatedBus, "campus", "mondayToThursdayVacation", "2026-12-15"))
    .toEqual(regularShuttleTimes(previousBus, "campus", "mondayToThursdayVacation", "2026-12-15"));
  expect(update.candidate.regularScopes).toEqual([expect.objectContaining({ startDate: "2026-12-08", endDate: "2026-12-10" })]);
  expect(update.changes).toEqual(expect.arrayContaining([
    expect.objectContaining({ date: "2026-12-07", before: times, after: times }),
    expect.objectContaining({ date: "2026-12-10", before: times, after: ["08:11"] }),
    expect.objectContaining({ date: "2026-12-11", before: previousBus.schedules.friday, after: previousBus.schedules.friday }),
    expect.objectContaining({ date: "2026-12-14", before: times, after: times }),
  ]));

  const restored = restoreShuttleAdminChange({ ...original, buses: update.candidate.buses }, {
    previousBuses: original.buses, previousCalendar: original.calendar, specialIds: [],
    regularRouteIds: update.candidate.regularRouteIds, regularScopes: update.candidate.regularScopes,
  }, new Date("2026-12-09T00:00:00+09:00"), true);
  expect(restored.issues).toEqual([]);
  expect(restored.candidate.regularScopes).toEqual([expect.objectContaining({ startDate: "2026-12-09", endDate: "2026-12-10" })]);
  const restoredBus = restored.candidate.buses.find(bus => bus.id === "shuttle-0")!;
  expect(regularShuttleTimes(restoredBus, "hwarangdae", "mondayToThursday", "2026-12-08")).toEqual(["08:11"]);
  for (const date of ["2026-12-09", "2026-12-10", "2026-12-14"]) {
    expect(regularShuttleTimes(restoredBus, "hwarangdae", "mondayToThursday", date)).toEqual(times);
  }
});

it("retains the published segments on either side of a winter edit and rejects the old truncated queue payload", () => {
  const original = base();
  const bus = original.buses.find(item => item.id === "shuttle-0")!;
  const profile = bus.regularProfiles!.find(item => item.origin === "hwarangdae" && item.dayGroup === "mondayToThursday")!;
  const revised = buildShuttleAdminChange(original, {
    kind: "regular", id: profile.draftId!, name: "동계 변경",
    profiles: [{ ...profile, startDate: "2026-12-17", endDate: "2026-12-21", times: ["09:03"] }],
  }, now);
  expect(revised.issues).toEqual([]);
  const revisedBus = revised.candidate.buses.find(item => item.id === bus.id)!;
  for (const date of ["2026-12-16", "2026-12-22", "2027-01-12"]) {
    expect(regularShuttleTimes(revisedBus, "hwarangdae", "mondayToThursdayVacation", date)).toEqual(profile.times);
  }
  expect(revisedBus.regularProfiles).toEqual(expect.arrayContaining(
    bus.regularProfiles!.filter(item => item.id !== profile.id),
  ));
  expect(revised.changes).toContainEqual(expect.objectContaining({ date: "2026-12-22", before: profile.times, after: profile.times }));

  const stale = structuredClone(revised.candidate);
  const staleBus = stale.buses.find(item => item.id === bus.id)!;
  staleBus.regularProfiles = staleBus.regularProfiles!.filter(item => item.origin !== "hwarangdae" || item.startDate !== "2026-12-22");
  stale.regularScopes![0].endDate = "2027-01-12";
  expect(validateRegularPublication(original, stale, now)).toContainEqual(
    expect.objectContaining({ code: "REGULAR_SCOPE_CHANGED", date: "2026-12-22" }),
  );
  expect(validateRegularPublication(original, revised.candidate, new Date("2026-12-18T00:00:00+09:00")))
    .toContainEqual(expect.objectContaining({ code: "DATE_ELAPSED", date: "2026-12-17" }));
});

it("rejects a regular suspension, a wrong weekday, and a profile-derived or unconfirmed season", () => {
  const original = base();
  const row = fallLegacy.profiles[0];
  const update = (profile: typeof row) => buildShuttleAdminChange(original, { ...fallLegacy, profiles: [profile] }, now);
  expect(update({ ...row, times: [] }).issues).toContainEqual(expect.objectContaining({ code: "EMPTY_REGULAR_TIMES", rowId: row.id }));
  expect(update({ ...row, startDate: "2026-12-11", endDate: "2026-12-11" }).issues)
    .toContainEqual(expect.objectContaining({ code: "NO_REGULAR_WEEKDAY", rowId: row.id }));

  const requested = { ...row, startDate: "2027-02-08", endDate: "2027-02-11" };
  original.calendar.semesterPeriods.push({
    id: "regular-fixture", name: "프로필에서 생성된 기간", scheduleType: "semester", startDate: requested.startDate, endDate: requested.endDate,
  });
  expect(update(requested).issues).toContainEqual(expect.objectContaining({ code: "UNCONFIRMED_REGULAR_PERIOD", rowId: row.id }));
  expect(update({ ...row, endDate: "2026-12-15" }).issues)
    .toContainEqual(expect.objectContaining({ code: "UNCONFIRMED_REGULAR_PERIOD", rowId: row.id }));

  const suspension = buildShuttleAdminChange(original, {
    ...draft, rows: [{ ...draft.rows[0], mode: "suspend", times: [], dates: ["2026-12-08"] }],
  }, now);
  expect(suspension.issues).toEqual([]);
  expect(suspension.changes.filter(change => change.closed)).toEqual([
    expect.objectContaining({ date: "2026-12-08", after: [], closed: true }),
  ]);
});

it("shows the next matching Friday and distinguishes confirmed closure from an unpublished direction", () => {
  const original = base();
  const row = fallLegacy.profiles[0];
  const friday = buildShuttleAdminChange(original, {
    ...fallLegacy, profiles: [{ ...row, dayGroup: "friday", startDate: "2026-12-11", endDate: "2026-12-11" }],
  }, now);
  expect(friday.issues).toEqual([]);
  expect(friday.changes.map(change => change.date)).toEqual(expect.arrayContaining(["2026-12-11", "2026-12-12", "2026-12-18"]));
  expect(friday.changes.find(change => change.date === "2026-12-12")).toMatchObject({ after: [], closed: true });
  expect(friday.candidate.buses[0].regularProfiles).not.toContainEqual(expect.objectContaining({ season: "semester", dayGroup: "friday", startDate: "2026-12-12" }));

  const official = { sourceUrl: "https://www.syu.ac.kr/school-life/school-bus/", verifiedAt: now.toISOString() };
  original.calendar.serviceExceptions = [
    { ...official, date: "2026-12-08", routeId: "shuttle-1", times: ["07:05"] },
    { ...official, date: "2026-12-09", routeId: "shuttle-0", times: ["07:15"] },
  ];
  const preview = buildShuttleAdminChange({
    ...original, holidays: { ...original.holidays, holidays: [{ date: "2026-12-10", names: ["시험 공휴일"] }] },
  }, fallLegacy, now);
  expect(preview.issues).toEqual([]);
  expect(preview.changes.find(change => change.date === "2026-12-08")).toMatchObject({ after: [], closed: true });
  expect(preview.changes.find(change => change.date === "2026-12-09")).toMatchObject({ after: ["07:15"] });
  expect(preview.changes.find(change => change.date === "2026-12-09")).not.toHaveProperty("closed");
  expect(preview.changes.find(change => change.date === "2026-12-10")).toMatchObject({ after: [], closed: true });

  const bus = original.buses.find(item => item.id === "shuttle-0")!;
  const winter = bus.regularProfiles!.find(item => item.origin === "campus" && item.dayGroup === "mondayToThursday")!;
  const newWinter = buildShuttleAdminChange(original, {
    id: winter.draftId!, kind: "regular", name: "동계 변경",
    profiles: [{ ...winter, endDate: "2026-12-17", times: ["09:03"] }],
  }, now);
  expect(newWinter.issues).toEqual([]);
  const beforeWinter = newWinter.changes.find(change => change.date === "2026-12-14");
  expect(beforeWinter).toMatchObject({ before: [], after: [] });
  expect(beforeWinter).not.toHaveProperty("closed");
});
