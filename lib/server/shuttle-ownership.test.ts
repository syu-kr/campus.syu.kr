// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { ShuttleBusSchedule, ShuttleSpecialPeriod, ShuttleSpecialPeriods } from "../../types/transit";
import { preserveOwnedShuttlePayload } from "./shuttle-ownership";

const encode = (data: unknown) => Buffer.from(JSON.stringify(data));
const period = (id: string, name: string, dates = ["2026-12-08", "2026-12-10"], routes = ["shuttle-0"]): ShuttleSpecialPeriod => ({
  id, name, startDate: dates[0], endDate: dates.at(-1)!, applicableDates: dates, routes, description: name, type: "replace",
});
const calendar = (specialPeriods: ShuttleSpecialPeriod[], semesterName = "학기"): ShuttleSpecialPeriods => ({
  specialPeriods, vacationPeriods: [],
  semesterPeriods: [{ id: "semester", name: semesterName, startDate: "2026-09-01", endDate: "2026-12-14", scheduleType: "semester" }],
});
const route = (id: string, routeName: string, firstTime: string): ShuttleBusSchedule => ({
  id, routeName, startLocation: "학교", endLocation: "역", lastUpdated: "2026-11-30",
  schedules: { mondayToThursday: [firstTime], friday: [], mondayToThursdayVacation: [], fridayVacation: [] },
});

describe("shuttle ownership overlays for the scheduled producer and public restore", () => {
  it("preserves an adopted notice and a canceled ID while publishing unowned dates and the rest of the calendar", () => {
    const active = calendar([period("adopted", "정정된 시간표")]);
    const incoming = calendar([
      period("adopted", "예전 시간표"),
      period("canceled", "취소된 시간표"),
      period("git", "비연속 일정 사이의 새 운행", ["2026-12-09"]),
    ], "새 학기 이름");
    const ownership = { revision: 3, specialIds: ["adopted", "canceled"], regularRouteIds: [] };
    const merged = preserveOwnedShuttlePayload("shuttle-special-periods.json", encode(incoming), encode(active), ownership);
    expect(JSON.parse(merged.toString())).toEqual({ ...incoming, specialPeriods: [active.specialPeriods[0], incoming.specialPeriods[2]] });
    const restored = preserveOwnedShuttlePayload("shuttle-special-periods.json", encode(calendar([])), encode(active), ownership);
    expect(JSON.parse(restored.toString())).toEqual(active);
  });

  it("rejects a newly changed Git schedule that overlaps an adopted route and date", () => {
    const active = calendar([period("adopted", "운행 일정")]);
    const incoming = calendar([period("different-id", "겹치는 일정", ["2026-12-10"], ["all"])]);
    expect(() => preserveOwnedShuttlePayload("shuttle-special-periods.json", encode(incoming), encode(active), {
      revision: 2, specialIds: ["adopted"], regularRouteIds: [],
    })).toThrow(/different-id/);
  });

  it("keeps managed regular departure arrays and allows Git to update route metadata and other routes", () => {
    const active = [route("shuttle-0", "현재 화랑대", "09:20"), route("shuttle-1", "현재 석계", "10:00")];
    const incoming = [route("shuttle-0", "새 화랑대 표기", "08:00"), route("shuttle-1", "새 석계 표기", "10:10")];
    const merged = preserveOwnedShuttlePayload("shuttle-bus-schedule.json", encode(incoming), encode(active), {
      revision: 2, specialIds: [], regularRouteIds: ["shuttle-0"],
    });
    expect(JSON.parse(merged.toString())).toEqual([{ ...incoming[0], schedules: active[0].schedules }, incoming[1]]);
  });
});
