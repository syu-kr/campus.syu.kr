import { useState } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SchedulePageClient from "./SchedulePageClient";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getDictionary } from "@/lib/i18n";
import { PUBLIC_HOLIDAY_SOURCE_URL } from "@/lib/public-holidays";
import type { PublicHolidaySnapshot } from "@/types/public-holidays";

const queryOverrides = vi.hoisted(() => ({} as Record<string, { data?: unknown; isError?: boolean }>));
vi.mock("@/lib/use-url-search", () => ({ useUrlSearch: () => useState("") }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey, initialData }: { queryKey: string[]; initialData: unknown }) => ({
    data: initialData, isLoading: false, isError: false, refetch: vi.fn(), ...queryOverrides[queryKey[0]],
  }),
}));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(new Date("2026-10-09T03:00:00Z"));
  Object.keys(queryOverrides).forEach((key) => delete queryOverrides[key]);
});
afterEach(() => vi.useRealTimers());

describe("academic schedule search", () => {
  it("shows only matching list results during search and restores the full list after clearing", () => {
    render(<SchedulePageClient initialDateStringDot="2026.10.04" initialNowIso="2026-10-04T03:00:00Z" initialSchedules={[
      { id: "fall", title: "가을 행사", startDate: "2026.10.10", endDate: "2026.10.10", category: "event" },
      { id: "exam", title: "중간고사", startDate: "2026.10.20", endDate: "2026.10.24", category: "exam" },
      { id: "holiday", title: "겨울방학", startDate: "2026.12.20", endDate: "2026.12.31", category: "holiday" },
    ]} />);
    const october = () => screen.getByRole("list", { name: "2026.10" });
    expect(within(october()).getAllByRole("heading").map(h => h.textContent)).toEqual(["가을 행사", "중간고사"]);
    expect(october().querySelector(".rounded-card")).toBeNull();
    expect(screen.getByRole("link", { name: "이번 달 일정으로 이동" })).toHaveAttribute("href", "#schedule-month-2026-10");
    expect(screen.getByRole("heading", { name: "겨울방학" })).toBeInTheDocument();
    const input = screen.getByRole("textbox", { name: "일정 검색..." });
    expect(input.closest(".rounded-card")).toBeNull();
    const monthStyles = screen.getByRole("heading", { name: "2026.10" }).className;
    const titleStyles = within(october()).getByRole("heading", { name: "중간고사" }).className;
    fireEvent.change(input, { target: { value: " 중간 " } });
    expect(october().parentElement?.closest(".rounded-card")).toBeNull();
    expect(screen.getByRole("heading", { name: "2026.10" }).className).toBe(monthStyles);
    expect(within(october()).getByRole("heading", { name: "중간고사" }).className).toBe(titleStyles);
    expect(within(october()).getAllByRole("listitem")).toHaveLength(1);
    expect(within(october()).getByText("시험")).toBeVisible();
    expect(screen.getAllByRole("heading", { name: "중간고사" })).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "겨울방학" })).not.toBeInTheDocument();
    const reset = screen.getByRole("button", { name: "검색 초기화" });
    expect(reset).toHaveClass("absolute");
    expect(input).toHaveClass("w-full", "pr-14");
    fireEvent.click(reset);
    expect(input).toHaveFocus();
    expect(input).toHaveValue("");
    expect(within(october()).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "겨울방학" })).toBeInTheDocument();
  });
});

function holidaySnapshot(overrides: Partial<PublicHolidaySnapshot> = {}): PublicHolidaySnapshot {
  return {
    schemaVersion: 1,
    sourceUrl: PUBLIC_HOLIDAY_SOURCE_URL,
    lastSuccessAt: new Date().toISOString(),
    years: [2026],
    holidays: [{ date: "2026-10-09", names: ["한글날"] }],
    ...overrides,
  };
}

describe("academic calendar public holidays", () => {
  it("keeps exams and school events visible alongside the accessible holiday label and source", () => {
    const text = getDictionary("ko").publicHolidays;
    render(<SchedulePageClient initialDateStringDot="2026.10.09" initialNowIso="2026-10-09T03:00:00Z" initialPublicHolidays={holidaySnapshot()} initialSchedules={[
      { id: "school-holiday", title: "한글날", startDate: "2026.10.09", endDate: "2026.10.09", category: "event" },
      { id: "exam", title: "중간고사", startDate: "2026.10.09", endDate: "2026.10.10", category: "exam" },
      { id: "event", title: "보강", startDate: "2026.10.09", endDate: "2026.10.09", category: "event" },
    ]} />);

    const holidayButton = screen.getByRole("button", { name: /공휴일: 한글날, 시험/ });
    expect(holidayButton).toHaveAttribute("data-holiday", "true");
    expect(holidayButton).toHaveTextContent(/^9$/);
    expect(holidayButton).toHaveAccessibleName(/시험: 중간고사, 일정: 보강/);
    const week = holidayButton.parentElement!;
    expect(week.querySelector('[data-kind="holiday"]')).toHaveTextContent("한글날");
    expect(week.querySelector('[data-kind="exam"]')).toHaveTextContent("중간고사");
    expect(week.querySelector('[data-kind="schedule"]')).toHaveTextContent("보강");
    expect(within(week).getByText("10").closest("button")).not.toHaveAttribute("data-holiday");
    expect(holidayButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("heading", { name: "한글날" })).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "보강" })).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: text.source })) {
      expect(link).toHaveAttribute("href", PUBLIC_HOLIDAY_SOURCE_URL);
    }

    fireEvent.change(screen.getByRole("textbox", { name: "일정 검색..." }), { target: { value: "한글" } });
    expect(screen.getAllByRole("heading", { name: "한글날" })).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "보강" })).not.toBeInTheDocument();
  });

  it("warns when navigating into an uncovered year instead of claiming there are no holidays", () => {
    const text = getDictionary("ko").publicHolidays;
    render(<SchedulePageClient initialDateStringDot="2026.12.31" initialNowIso="2026-12-31T03:00:00Z" initialSchedules={[]} initialPublicHolidays={holidaySnapshot()} />);
    expect(screen.queryByText(text.unavailable)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "다음 달" }));
    expect(screen.getByRole("status")).toHaveTextContent(text.unavailable);
  });

  it("keeps known holidays with a stale warning and preserves unrelated school holiday ranges", () => {
    const text = getDictionary("ko").publicHolidays;
    render(<SchedulePageClient initialDateStringDot="2026.10.09" initialNowIso="2026-10-09T03:00:00Z" initialPublicHolidays={holidaySnapshot({ stale: true })} initialSchedules={[
      { id: "break", title: "겨울방학", startDate: "2026.12.20", endDate: "2026.12.31", category: "holiday" },
    ]} />);
    expect(screen.getByRole("status")).toHaveTextContent(text.stale);
    expect(screen.getByRole("button", { name: /공휴일: 한글날/ })).toBeInTheDocument();
    const breakRow = screen.getByRole("heading", { name: "겨울방학" }).parentElement!.parentElement!.parentElement!;
    expect(within(breakRow).getByText("일정")).toBeInTheDocument();
    expect(within(breakRow).queryByText(text.label)).not.toBeInTheDocument();
  });
});

describe("academic schedule content and sources", () => {
  it.each(["ko", "en"] as const)("keeps calendar content and only one set of source links at the bottom in %s", (locale) => {
    const dictionary = getDictionary(locale);
    const { container } = render(<LocaleProvider locale={locale}>
      <SchedulePageClient initialDateStringDot="2026.10.09" initialNowIso="2026-10-09T03:00:00Z"
        initialSchedules={[{ id: "exam", title: "중간고사", startDate: "2026.10.09", endDate: "2026.10.10", category: "exam" }]}
        initialPublicHolidays={holidaySnapshot()} />
    </LocaleProvider>);
    const schedule = screen.getByRole("heading", { name: "중간고사" });
    const source = screen.getByRole("link", { name: dictionary.pages.academicSchedule.title });
    const holidaySource = screen.getByRole("link", { name: dictionary.publicHolidays.source });

    expect(screen.getByText(locale === "en" ? "(2 items)" : "(2개)")).toBeVisible();
    expect(screen.getByRole("button", { name: locale === "ko" ? /한글날/ : /Hangeul Day/ })).toBeInTheDocument();
    expect(source).toHaveAttribute("href", "https://www.syu.ac.kr/academic/major-schedule/");
    expect(holidaySource).toHaveAttribute("href", PUBLIC_HOLIDAY_SOURCE_URL);
    expect(schedule.compareDocumentPosition(source) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(schedule.compareDocumentPosition(holidaySource) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText(dictionary.pages.academicSchedule.answer.title)).not.toBeInTheDocument();
    expect(screen.queryByText(dictionary.pages.academicSchedule.answer.question)).not.toBeInTheDocument();
    expect(screen.queryByText(dictionary.answerSummary.basisLabel, { exact: false })).not.toBeInTheDocument();
    expect(screen.queryByText(dictionary.answerSummary.unknownCheckedAt, { exact: false })).not.toBeInTheDocument();
    expect(container.querySelector("time, [data-answer-text], #academic-schedule-answer-schema")).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: dictionary.pages.academicSchedule.searchPlaceholder }), {
      target: { value: "중간고사" },
    });
    expect(screen.getByText(locale === "en" ? "(1 item)" : "(1개)")).toBeVisible();
  });

  it("updates calendar and list data while search leaves the selected day's schedules intact", () => {
    const props = { initialDateStringDot: "2026.10.09", initialNowIso: "2026-10-09T03:00:00Z", initialSchedules: [], initialPublicHolidays: holidaySnapshot() };
    const view = render(<SchedulePageClient {...props} />);
    expect(screen.getByRole("heading", { name: "한글날" })).toBeInTheDocument();

    queryOverrides.schedules = { data: [{ id: "exam", title: "변경된 시험", startDate: "2026.10.09", endDate: "2026.10.09", category: "exam" }] };
    queryOverrides["public-holidays"] = { data: holidaySnapshot({ lastSuccessAt: "2026-10-09T01:00:00Z", holidays: [] }) };
    view.rerender(<SchedulePageClient {...props} />);
    expect(screen.getByRole("heading", { name: "변경된 시험" })).toBeInTheDocument();
    expect(screen.queryByText("한글날")).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: "일정 검색..." }), { target: { value: "없는 검색어" } });
    expect(screen.queryByRole("heading", { name: "변경된 시험" })).not.toBeInTheDocument();
    expect(view.container.querySelector(".m3-schedule-selected")).toHaveTextContent("변경된 시험");
    expect(view.container.querySelector(".m3-calendar-band")).toHaveTextContent("변경된 시험");
    expect(screen.getByRole("link", { name: "학사일정" })).toBeInTheDocument();
  });

  it("refreshes holiday freshness warnings as the retained snapshot ages", () => {
    render(<SchedulePageClient initialDateStringDot="2026.10.09" initialNowIso="2026-10-09T03:00:00Z"
      initialSchedules={[]} initialPublicHolidays={holidaySnapshot({ lastSuccessAt: "2026-10-06T03:00:30Z" })} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(60 * 1000));
    expect(screen.getByRole("status")).toHaveTextContent(getDictionary("ko").publicHolidays.stale);
    expect(screen.getByRole("button", { name: /공휴일: 한글날/ })).toBeInTheDocument();
  });

  it("marks retained holiday data stale when its refresh fails", () => {
    queryOverrides["public-holidays"] = { data: holidaySnapshot(), isError: true };
    render(<SchedulePageClient initialDateStringDot="2026.10.09" initialNowIso="2026-10-09T03:00:00Z"
      initialSchedules={[]} />);
    expect(screen.getByRole("status")).toHaveTextContent(getDictionary("ko").publicHolidays.stale);
    expect(screen.getByRole("button", { name: /공휴일: 한글날/ })).toBeInTheDocument();
  });

  it.each([
    { label: "retained", schedules: [{ id: "exam", title: "변경 전 시험", startDate: "2026.10.09", endDate: "2026.10.09", category: "exam" as const }] },
    { label: "empty", schedules: [] },
  ])("keeps an error and retry when the $label academic data refresh fails", ({ schedules }) => {
    const dictionary = getDictionary("ko");
    const checkedAt = "2026-10-08T12:34:00Z";
    queryOverrides.schedules = { data: schedules, isError: true };
    render(<SchedulePageClient initialDateStringDot="2026.10.09" initialNowIso="2026-10-09T03:00:00Z"
      initialSchedules={schedules} initialPublicHolidays={holidaySnapshot({ lastSuccessAt: checkedAt })} />);

    expect(screen.getByText(dictionary.home.dashboard.loadFailedTitle)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: dictionary.home.dashboard.retry })).toBeInTheDocument();
    const source = screen.getByRole("link", { name: "학사일정" }).closest("li")!;
    expect(source).toHaveTextContent(dictionary.home.dashboard.loadFailedMessage);
    expect(source).not.toHaveTextContent(dictionary.answerSummary.unknownCheckedAt);
    expect(screen.getAllByRole("link").filter((link) => link.getAttribute("href")?.startsWith("https://"))).toHaveLength(2);
    if (schedules.length) {
      expect(screen.getByRole("heading", { name: "변경 전 시험" })).toBeInTheDocument();
    }
  });
});

it("keeps full English calendar labels when the day uses a compact bar", () => {
  render(<LocaleProvider locale="en"><SchedulePageClient
    initialDateStringDot="2026.10.09" initialNowIso="2026-10-09T03:00:00Z"
    initialPublicHolidays={holidaySnapshot({ holidays: [{ date: "2026-10-09", names: ["한글날"] }] })}
    initialSchedules={[{ id: "event", title: "행사", startDate: "2026.10.09", endDate: "2026.10.09", category: "event" }]}
  /></LocaleProvider>);
  const day = screen.getByRole("button", { name: /Public holiday: Hangeul Day, Schedule/ });
  expect(day.parentElement!.querySelector('[data-kind="holiday"]')).toHaveTextContent("Hangeul Day");
  expect(day.parentElement!.querySelector('[data-kind="schedule"]')).toHaveTextContent("행사");
  fireEvent.click(day);
  expect(day).toHaveAttribute("aria-pressed", "true");
});

it("keeps overlapping bars continuous across weeks and shows the full selected date after a month change", () => {
  const { container } = render(<SchedulePageClient
    initialDateStringDot="2026.12.27" initialNowIso="2026-12-27T03:00:00Z"
    initialPublicHolidays={holidaySnapshot({ holidays: [{ date: "2026-12-25", names: ["기독탄신일"] }] })}
    initialSchedules={[
      { id: "winter", title: "동계계절학기", startDate: "2026.12.21", endDate: "2027.01.12", category: "event" },
      { id: "grades", title: "성적확인 및 정정기간", startDate: "2026.12.22", endDate: "2026.12.28", category: "event" },
      { id: "christmas", title: "성탄절", startDate: "2026.12.25", endDate: "2026.12.25", category: "event" },
    ]}
  />);
  const grid = container.querySelector(".m3-calendar-month-grid")!;
  const detail = container.querySelector(".m3-schedule-selected")!;
  expect(grid.querySelectorAll(".m3-calendar-band")).toHaveLength(5);
  expect(grid.querySelector('[data-kind="holiday"]')).toHaveTextContent("성탄절");
  expect(grid.querySelector("[data-before][data-after]")).toHaveTextContent("동계계절학기");
  expect(screen.getByRole("heading", { name: "2026년 12월 27일의 일정" })).toBeInTheDocument();
  expect(detail.querySelectorAll(".m3-schedule-entry")).toHaveLength(2);
  expect(detail).toHaveTextContent("성적확인 및 정정기간");
  fireEvent.click(screen.getByRole("button", { name: /공휴일: 기독탄신일/ }));
  expect(detail.querySelectorAll(".m3-schedule-entry")).toHaveLength(3);
  expect(detail).toHaveTextContent("기독탄신일");
  fireEvent.click(screen.getByRole("button", { name: "다음 달" }));
  fireEvent.click(within(grid as HTMLElement).getByText("12"));
  expect(detail).toHaveTextContent("동계계절학기");
  expect(detail).not.toHaveTextContent("성적확인 및 정정기간");
});

it("counts only hidden events for each date and lets the user read all items", () => {
  const { container } = render(<SchedulePageClient
    initialDateStringDot="2026.10.01" initialNowIso="2026-10-01T03:00:00Z"
    initialPublicHolidays={holidaySnapshot()}
    initialSchedules={Array.from({ length: 4 }, (_, i) => ({
      id: String(i), title: `행사 ${i}`, startDate: "2026.10.09", endDate: "2026.10.09", category: "event",
    }))}
  />);
  expect(container.querySelectorAll(".m3-calendar-band[data-overflow]")).toHaveLength(2);
  expect(screen.getByText("+2")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /공휴일: 한글날/ }));
  expect(container.querySelectorAll(".m3-schedule-entry")).toHaveLength(5);
});

it("uses fixed English holiday names in list and calendar labels without changing Korean search matching", () => {
  const text = getDictionary("en").pages.academicSchedule;
  render(<LocaleProvider locale="en"><SchedulePageClient initialDateStringDot="2026.10.09" initialNowIso="2026-10-09T03:00:00Z" initialSchedules={[]} initialPublicHolidays={holidaySnapshot({ holidays: [
    { date: "2026-10-09", names: ["한글날"] }, { date: "2026-10-10", names: ["대체공휴일(한글날)"] },
    { date: "2026-01-01", names: ["1월1일"] }, { date: "2026-02-17", names: ["설날"] }, { date: "2026-03-01", names: ["삼일절"] },
  ] })} /></LocaleProvider>);
  expect(screen.getByRole("heading", { name: "New Year's Day" })).toBeInTheDocument();expect(screen.getByRole("heading", { name: "Seollal" })).toBeInTheDocument();expect(screen.getByRole("heading", { name: "Independence Movement Day" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Public holiday: Hangeul Day/ })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Substitute holiday (Hangeul Day)" })).toBeInTheDocument();
  fireEvent.change(screen.getByRole("textbox", { name: text.searchPlaceholder }), { target: { value: "대체공휴일" } });
  expect(screen.getByRole("heading", { name: "Substitute holiday (Hangeul Day)" })).toBeInTheDocument();expect(screen.queryByRole("heading", { name: "Seollal" })).not.toBeInTheDocument();
});

describe.each(["ko", "en"] as const)("current month schedule access in %s", (locale) => {
  it("links to the actual current month without changing chronological history or search results", () => {
    const dictionary = getDictionary(locale);
    const text = dictionary.pages.academicSchedule;
    render(
      <LocaleProvider locale={locale}>
        <SchedulePageClient initialDateStringDot="2026.10.09" initialNowIso="2026-10-09T03:00:00Z"
          initialPublicHolidays={holidaySnapshot({ holidays: [] })} initialSchedules={[
            { id: "past", title: "지난 일정", startDate: "2026.01.05", endDate: "2026.01.05", category: "event" },
            { id: "current", title: "이번 달 일정", startDate: "2026.10.20", endDate: "2026.10.20", category: "event" },
            { id: "future", title: "다가오는 일정", startDate: "2026.12.20", endDate: "2026.12.20", category: "event" },
          ]} />
      </LocaleProvider>,
    );

    const link = screen.getByRole("link", { name: text.currentMonthSchedules });
    expect(link).toHaveAttribute("href", "#schedule-month-2026-10");
    const target = screen.getByRole("heading", { level: 2, name: "2026.10" });
    expect(target.id).toBe(link.getAttribute("href")!.slice(1));
    expect(target).toHaveAttribute("tabindex", "-1");
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent).filter((label) => /^\d{4}\.\d{2}$/.test(label ?? "")))
      .toEqual(["2026.01", "2026.10", "2026.12"]);
    fireEvent.click(screen.getByRole("button", { name: text.nextMonth }));
    expect(link).toHaveAttribute("href", "#schedule-month-2026-10");

    fireEvent.change(screen.getByRole("textbox", { name: text.searchPlaceholder }), { target: { value: "다가오는" } });
    expect(screen.queryByRole("link", { name: text.currentMonthSchedules })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "다가오는 일정" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: text.resetSearch }));
    expect(screen.getByRole("link", { name: text.currentMonthSchedules })).toHaveAttribute("href", "#schedule-month-2026-10");
  });

  it("does not offer a jump when the current month has no schedule group", () => {
    const dictionary = getDictionary(locale);
    render(
      <LocaleProvider locale={locale}>
        <SchedulePageClient initialDateStringDot="2026.10.09" initialNowIso="2026-10-09T03:00:00Z"
          initialPublicHolidays={holidaySnapshot({ holidays: [] })} initialSchedules={[
            { id: "past", title: "지난 일정", startDate: "2026.01.05", endDate: "2026.01.05", category: "event" },
          ]} />
      </LocaleProvider>,
    );
    expect(screen.queryByRole("link", { name: dictionary.pages.academicSchedule.currentMonthSchedules })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "지난 일정" })).toBeInTheDocument();
  });
});
