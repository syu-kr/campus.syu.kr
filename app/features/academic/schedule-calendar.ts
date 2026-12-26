import { isScheduleOnDate } from "@/lib/home";
import type { AcademicSchedule } from "@/types";

// With four events the fourth title takes the same space as an overflow count.
const MOBILE_ROWS = 4;

export function isPublicHoliday(schedule: AcademicSchedule) {
  return schedule.id.startsWith("public-holiday-");
}

export function calendarDaySchedules(schedules: readonly AcademicSchedule[], date: string) {
  const active = schedules.filter(item => isScheduleOnDate(item, date));
  // A school holiday range can also be supplied as individual public holidays.
  // Keep school-only days (e.g. the final Sunday of a longer Chuseok break).
  const holiday = active.find(isPublicHoliday);
  return holiday ? active.filter(item =>
    item === holiday || item.category === "exam" || item.title !== holiday.title
  ) : active;
}

// Aliases are for narrow bars only. Selection, search and accessible names keep the source title.
const shortTitles: Record<string, string> = {
  "교수협의회": "협의회",
  "성적입력기간": "성적입력",
  "성적확인 및 정정기간": "성적정정",
  "중간고사 성적입력기간": "성적입력",
  "수강신청 확인 및 정정기간": "수강정정",
  "수강신청 확인 및 정정 기간": "수강정정",
  "교직과정 이수 예정 신청자 접수": "교직 신청",
  "중간강의평가": "강의평가",
  "온라인수업 권장주간": "온라인 권장",
  "교역자계절대학": "교역자대학",
  "후기 학위수여 기념주간": "학위수여",
  "계절학기 성적입력기간": "성적입력",
  "동계계절학기": "계절학기",
  "하계계절학기": "계절학기",
  "개강 / 입학식": "개강·입학",
  "계절학기 성적확인 및 정정기간": "성적정정",
  "대학수학능력시험": "수능",
  "휴·복학 만기일": "휴·복학",
  "전국동시지방선거": "지방선거",
  "전기 학위수여식": "학위식",
  "신입생ㆍ편입생 수강신청": "수강신청",
  "편입생 오리엔테이션": "편입 OT",
  "신년 교례회 및 시무식": "시무식",
};

export function calendarLabels(title: string) {
  const long = title.replace(/\s*\(\d+주차\)$/, "")
    .replace(/^기독탄신일$/, "성탄절")
    .replace(/^1월1일$/, "신정");
  const short = long.startsWith("대체공휴일") ? "대체휴일"
    : Object.hasOwn(shortTitles, long) ? shortTitles[long] : long;
  return { long, short };
}

type CalendarSegment = {
  schedule: AcademicSchedule;
  startColumn: number;
  endColumn: number;
  lane: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
};

type CalendarWeek = {
  dates: (string | null)[];
  segments: CalendarSegment[];
  laneCount: number;
  mobileLanes: number;
};

function placeSegments(week: CalendarWeek, previous?: CalendarWeek) {
  const { segments, laneCount, mobileLanes } = week;
  const laneEnds = Array<number>(laneCount).fill(0);
  // Keep continuing bars in place when the new week still needs that many rows.
  for (const prior of previous?.segments ?? []) {
    if (!prior.continuesAfter || prior.endColumn !== 7 || prior.lane > laneCount) continue;
    const segment = segments.find((item) => item.schedule === prior.schedule && item.startColumn === 1);
    if (!segment) continue;
    segment.lane = prior.lane;
    laneEnds[prior.lane - 1] = segment.endColumn;
  }
  for (const segment of segments) {
    if (segment.lane) continue;
    const index = laneEnds.findIndex((end) => end < segment.startColumn);
    segment.lane = index + 1;
    laneEnds[index] = segment.endColumn;
  }

  // Prefer public holidays in the first three rows without splitting existing bars.
  if (laneCount <= mobileLanes) return;
  const holidayLanes = new Set(
    segments
      .filter(({ schedule }) => isPublicHoliday(schedule))
      .map(({ lane }) => lane),
  );
  for (const lane of holidayLanes) {
    if (lane <= mobileLanes) continue;
    let swap = mobileLanes;
    while (swap && holidayLanes.has(swap)) swap--;
    if (!swap) break;
    for (const item of segments) {
      if (item.lane === swap) item.lane = lane;
      else if (item.lane === lane) item.lane = swap;
    }
    holidayLanes.add(swap);
  }
}

/** Zero-based month, Sunday-first weeks, one-based inclusive grid coordinates. */
export function buildScheduleCalendar(
  year: number,
  month: number,
  schedules: readonly AcademicSchedule[],
): CalendarWeek[] {
  const offset = new Date(year, month, 1).getDay();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const key = `${year}.${String(month + 1).padStart(2, "0")}.`;
  const ordered = schedules
    .filter((item) => item.startDate <= key + lastDay && item.endDate >= key + "01")
    .sort((a, b) =>
      a.startDate.localeCompare(b.startDate) ||
      Number(b.category === "exam") - Number(a.category === "exam") ||
      b.endDate.localeCompare(a.endDate),
    );
  const weeks: CalendarWeek[] = [];
  for (let start = 1 - offset; start <= lastDay; start += 7) {
    const dates = Array.from({ length: 7 }, (_, index) => {
      const day = start + index;
      return day < 1 || day > lastDay ? null : key + String(day).padStart(2, "0");
    });
    const segments: CalendarSegment[] = [];
    let laneCount = 0;
    dates.forEach((date, index) => {
      if (!date) return;
      const active = calendarDaySchedules(ordered, date);
      laneCount = Math.max(laneCount, active.length);
      for (const schedule of active) {
        const bar = segments.find(item => item.schedule === schedule && item.endColumn === index);
        if (bar) {
          bar.endColumn = index + 1;
          bar.continuesAfter = date < schedule.endDate;
        } else {
          segments.push({
            schedule,
            startColumn: index + 1,
            endColumn: index + 1,
            lane: 0,
            continuesBefore: date > schedule.startDate,
            continuesAfter: date < schedule.endDate,
          });
        }
      }
    });
    const mobileLanes = laneCount > MOBILE_ROWS ? MOBILE_ROWS - 1 : laneCount;
    const week = { dates, segments, laneCount, mobileLanes };
    placeSegments(week, weeks.at(-1));
    weeks.push(week);
  }
  return weeks;
}
