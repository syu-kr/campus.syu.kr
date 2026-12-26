import { describe, expect, it } from "vitest";
import type { AcademicSchedule } from "@/types";
import { buildScheduleCalendar, calendarDaySchedules, calendarLabels } from "./schedule-calendar";

function event(
  id: string,
  startDate: string,
  endDate = startDate,
  category: AcademicSchedule["category"] = "event",
): AcademicSchedule {
  return { id, title: id, startDate, endDate, category };
}

describe("buildScheduleCalendar", () => {
  it("shows the official holiday once, leaving school-only dates and same-name exams intact", () => {
    const school = { ...event("school", "2026.09.24", "2026.09.27"), title: "추석" };
    const holiday = { ...event("public-holiday-2026-09-25", "2026.09.25"), title: "추석" };
    const exam = { ...event("exam", "2026.09.25", undefined, "exam"), title: "추석" };
    const schedules = [school, holiday, exam];
    expect(calendarDaySchedules(schedules, "2026.09.25")).toEqual([holiday, exam]);
    expect(calendarDaySchedules(schedules, "2026.09.27")).toEqual([school]);
    const weeks = buildScheduleCalendar(2026, 8, schedules);
    expect(weeks[3].segments.filter(s => s.schedule === school)).toMatchObject([
      { startColumn: 5, endColumn: 5 }, { startColumn: 7, endColumn: 7 },
    ]);
  });

  it("uses a fourth mobile row for a title before reserving it for overflow", () => {
    const events = Array.from({ length: 5 }, (_, i) => event(String(i), "2027.02.22"));
    expect(buildScheduleCalendar(2027, 1, events.slice(0, 4))[3].mobileLanes).toBe(4);
    expect(buildScheduleCalendar(2027, 1, events)[3].mobileLanes).toBe(3);
  });

  it("keeps compact names specific to the calendar", () => {
    expect(calendarLabels("성적확인 및 정정기간")).toEqual({ long: "성적확인 및 정정기간", short: "성적정정" });
    expect(calendarLabels("기말고사(15주차)").long).toBe("기말고사");
    expect(calendarLabels("MVP CAMP(2차)").short).toBe("MVP CAMP(2차)");
  });

  it("splits a range at week and year boundaries without filling adjacent months", () => {
    const winter = event("winter", "2026.12.21", "2027.01.12");
    const december = buildScheduleCalendar(2026, 11, [winter]);
    const january = buildScheduleCalendar(2027, 0, [winter]);
    expect(december).toHaveLength(5);
    expect(december[4].dates).toEqual([
      "2026.12.27", "2026.12.28", "2026.12.29", "2026.12.30", "2026.12.31", null, null,
    ]);
    expect(january).toHaveLength(6);
    expect(january[0].dates).toEqual([null, null, null, null, null, "2027.01.01", "2027.01.02"]);
    expect([...december, ...january].flatMap((week) => week.segments)).toMatchObject([
      { startColumn: 2, endColumn: 7, continuesBefore: false, continuesAfter: true },
      { startColumn: 1, endColumn: 5, continuesBefore: true, continuesAfter: true },
      { startColumn: 6, endColumn: 7, continuesBefore: true, continuesAfter: true },
      { startColumn: 1, endColumn: 7, continuesBefore: true, continuesAfter: true },
      { startColumn: 1, endColumn: 3, continuesBefore: true, continuesAfter: false },
    ]);
  });

  it("places exams first on a shared start date and reuses rows after inclusive ends", () => {
    const grades = event("grades", "2026.12.08", "2026.12.21");
    const exam = event("exam", "2026.12.08", "2026.12.14", "exam");
    const faculty = event("faculty", "2026.12.15");
    const winter = event("winter", "2026.12.21", "2027.01.12");
    const review = event("review", "2026.12.22", "2026.12.28");
    const weeks = buildScheduleCalendar(2026, 11, [grades, review, winter, faculty, exam]);
    expect(weeks.map((week) => week.laneCount)).toEqual([0, 2, 2, 2, 2]);
    expect(weeks[1].segments).toMatchObject([
      { schedule: exam, lane: 1 }, { schedule: grades, lane: 2 },
    ]);
    expect(weeks[2].segments).toMatchObject([
      { schedule: exam, lane: 1 }, { schedule: grades, lane: 2 },
      { schedule: faculty, lane: 1, startColumn: 3, endColumn: 3 },
    ]);
    expect(weeks[3].segments).toMatchObject([
      { schedule: grades, lane: 2, endColumn: 2 },
      { schedule: winter, lane: 1, startColumn: 2 },
      { schedule: review, lane: 2, startColumn: 3 },
    ]);
  });

  it("keeps all overlaps, prioritizes official holidays and removes idle rows the next week", () => {
    const holiday = event("public-holiday-2026-12-25", "2026.12.25", undefined, "holiday");
    const weeks = buildScheduleCalendar(2026, 11, [
      event("exam", "2026.12.21", "2026.12.25", "exam"),
      event("break", "2026.12.21", "2026.12.28", "holiday"),
      event("meeting", "2026.12.22", "2026.12.25"),
      event("review", "2026.12.22", "2026.12.26"),
      holiday,
    ]);
    const crowded = weeks[3];
    expect(crowded.laneCount).toBe(5);
    expect(new Set(crowded.segments.map((item) => item.lane))).toEqual(new Set([1, 2, 3, 4, 5]));
    expect(crowded.segments.find((item) => item.schedule === holiday)?.lane).toBeLessThanOrEqual(3);
    expect(weeks[4].laneCount).toBe(1);
    expect(weeks[4].segments).toMatchObject([{ lane: 1, schedule: { id: "break" } }]);
  });

  it("includes leap day and excludes out-of-month schedules", () => {
    const weeks = buildScheduleCalendar(2028, 1, [
      event("before", "2028.01.31"), event("leap", "2028.02.29"), event("after", "2028.03.01"),
    ]);
    expect(weeks.flatMap((week) => week.dates).filter(Boolean)).toHaveLength(29);
    expect(weeks.flatMap((week) => week.segments)).toMatchObject([
      { schedule: { id: "leap" }, startColumn: 3, endColumn: 3 },
    ]);
  });
});
