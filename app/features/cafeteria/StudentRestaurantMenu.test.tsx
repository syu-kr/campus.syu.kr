import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getDictionary, type Locale } from "@/lib/i18n";
import { StudentRestaurantMenu } from "./StudentRestaurantMenu";
import type { StudentRestaurantInitialData } from "./useStudentRestaurantMenu";

const publicUrl = "https://example.github.io/data/cafeteria/student-restaurant-1.json";
const menu = {
  updatedAt: "2026-10-15T00:00:00Z",
  weekStart: "2026-10-12",
  days: [
    { date: "2026-10-12", breakfast: ["월요일 조식"], lunch: ["월요일 중식"], dinner: ["월요일 석식"] },
    { date: "2026-10-15", breakfast: [], lunch: ["목요일 중식"], dinner: null },
  ],
};
const cafeteriaText = getDictionary("ko").pages.cafeteria;
const text = cafeteriaText.studentRestaurant;
const clients: QueryClient[] = [];

function renderMenu(
  today = "2026-10-15",
  locale: Locale = "ko",
  firebaseDataEnabled = false,
  client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } }),
  initial?: StudentRestaurantInitialData,
) {
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <LocaleProvider locale={locale}>
        <StudentRestaurantMenu today={today} firebaseDataEnabled={firebaseDataEnabled} initial={initial} />
      </LocaleProvider>
    </QueryClientProvider>,
  );
}

function mockJson(value: unknown) {
  return vi.fn().mockImplementation(async () => Response.json(value));
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CAFETERIA_JSON_URL", publicUrl);
  vi.stubGlobal("fetch", mockJson(menu));
});

afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Manna House menu", () => {
  it.each(["ko", "en"] as const)("includes dated initial meals in %s server HTML without running fetch", (locale) => {
    const client = new QueryClient();
    const response = renderToString(
      <QueryClientProvider client={client}>
        <LocaleProvider locale={locale}>
          <StudentRestaurantMenu today="2026-10-15" firebaseDataEnabled initial={{ menu, fetchedAt: Date.now() }} />
        </LocaleProvider>
      </QueryClientProvider>,
    );
    expect(response).toContain("목요일 중식");
    expect(response).toContain("2026-10-15");
    expect(response).not.toContain(getDictionary(locale).pages.cafeteria.studentRestaurant.loading);
    expect(fetch).not.toHaveBeenCalled();
    client.clear();
  });

  it.each(["2026-10-17", "2026-10-18"])("hides weekend meals even when published on %s", async today => {
    vi.stubGlobal("fetch", mockJson({ ...menu, days: [...menu.days,
      { date: today, breakfast: ["주말 조식"], lunch: ["주말 중식"], dinner: ["주말 석식"] }],
    }));
    renderMenu(today);
    expect(screen.getByText(cafeteriaText.weekendMessage)).toBeInTheDocument();
    expect(await screen.findByText("월요일 중식")).toBeInTheDocument();
    expect(screen.queryByText("주말 중식")).not.toBeInTheDocument();
    expect(screen.queryByText(cafeteriaText.missingToday)).not.toBeInTheDocument();
  });
  it("shows today's menu above the weekly menu and distinguishes closed from unreadable meals", async () => {
    renderMenu();
    expect(await screen.findByText("목요일 중식")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/public-data/student-restaurant-1.json", expect.objectContaining({
      cache: "no-store", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
    }));
    expect(screen.getByRole("region", { name: text.title })).toBeInTheDocument();
    expect(screen.queryByText(/마지막 정상 분석|Last successful analysis/)).not.toBeInTheDocument();
    expect(document.querySelector(`time[datetime="${menu.updatedAt}"]`)).toBeNull();
    expect(screen.queryByRole("button", { name: getDictionary("ko").home.overview.refresh })).not.toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      cafeteriaText.todayMenu, cafeteriaText.operationHours, cafeteriaText.weeklyMenu,
    ]);
    const today = screen.getByRole("region", { name: cafeteriaText.todayMenu });
    expect(today).toHaveAttribute("id", "today-menu");
    expect(screen.getByRole("region", { name: text.title })).toHaveAttribute("data-has-today-menu", "true");
    expect(within(today).getByText("목요일 중식")).toBeInTheDocument();
    expect(within(today).getByText(cafeteriaText.closedMeal)).toBeInTheDocument();
    expect(within(today).getByText(text.unknownMeal)).toBeInTheDocument();
    const weekly = screen.getByRole("region", { name: cafeteriaText.weeklyMenu });
    expect(within(weekly).getByText("월요일 조식")).toBeInTheDocument();
    expect(within(weekly).queryByText("목요일 중식")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "2026-10-12" })).not.toBeInTheDocument();
    expect(screen.queryByText(text.empty)).not.toBeInTheDocument();
  });

  it("provides a keyboard-focusable weekly link back to today's menu", async () => {
    renderMenu();
    const redirect = await screen.findByRole("button", { name: cafeteriaText.todayMenuRedirect });
    const today = screen.getByRole("region", { name: cafeteriaText.todayMenu });
    const scrollIntoView = vi.fn();
    today.scrollIntoView = scrollIntoView;
    redirect.focus();
    expect(redirect).toHaveFocus();
    fireEvent.click(redirect);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
  });

  it.each(["ko", "en"] as const)("places the extraction notice first and displays the Haksik app's hours (%s)", async (locale) => {
    const copy = getDictionary(locale).pages.cafeteria;
    renderMenu("2026-10-15", locale);
    const note = await screen.findByText(copy.studentRestaurant.extractionNote);
    const today = screen.getByRole("region", { name: copy.todayMenu });
    expect(note.compareDocumentPosition(today) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByText(copy.studentRestaurant.extractionNote)).toHaveLength(1);
    expect(screen.getByRole("heading", { name: copy.operationHours })).toBeVisible();
    const meals = locale === "en" ? ["Breakfast", "Lunch", "Dinner"] : ["아침", "점심", "저녁"];
    for (const [index, hours] of ["07:40 ~ 08:50", "11:45 ~ 13:20", "16:50 ~ 18:20"].entries()) {
      const value = screen.getByText(hours, { selector: "dd" });
      expect(value.previousElementSibling).toHaveTextContent(meals[index]);
    }
    expect(screen.getByText(copy.studentRestaurant.hoursReference)).toHaveTextContent("학식");
    expect(screen.queryByText(/08:00/)).not.toBeInTheDocument();
    expect(screen.getByText(copy.studentRestaurant.allergyMessage)).toBeInTheDocument();
    expect(within(today).getByRole("heading", { name: copy.todayMenu })).toBeInTheDocument();
  });

  it("shows the original ingredients beside the right meal without labelling them as allergens", async () => {
    vi.stubGlobal("fetch", mockJson({
      ...menu,
      days: [{ ...menu.days[1], ingredients: { breakfast: [], lunch: ["밀", "우유,계란"], dinner: null } }],
    }));
    renderMenu();
    const today = screen.getByRole("region", { name: cafeteriaText.todayMenu });
    expect(await within(today).findByText("밀, 우유,계란")).toBeInTheDocument();
    expect(within(today).getAllByText(text.ingredientsTitle)).toHaveLength(3);
    expect(within(today).getByText(text.ingredientsNotListed)).toBeInTheDocument();
    expect(within(today).getByText(text.ingredientsUnavailable)).toBeInTheDocument();
    expect(screen.getByText(text.allergyMessage)).toBeInTheDocument();
  });

  it("shows a loading state until the public JSON arrives", async () => {
    let finish!: (value: unknown) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise((resolve) => { finish = resolve; })));
    renderMenu();
    expect(screen.getByRole("status", { name: text.loading })).toHaveAttribute("aria-busy", "true");
    finish({ ok: true, json: async () => menu });
    expect(await screen.findByText("목요일 중식")).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: text.loading })).not.toBeInTheDocument();
  });

  it.each([
    ["2026-10-19", cafeteriaText.todayMenu],
    ["2026-10-25", cafeteriaText.weeklyMenu],
  ])("shows one neutral empty state when only a previous week is stored on %s", async (date, section) => {
    renderMenu(date);
    const region = screen.getByRole("region", { name: section });
    expect(await within(region).findByText("금주 식단 데이터가 없습니다.")).toBeInTheDocument();
    expect(screen.getAllByText(text.empty)).toHaveLength(1);
    expect(within(region).queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText(text.extractionNote)).not.toBeInTheDocument();
    expect(screen.queryByText(cafeteriaText.missingToday)).not.toBeInTheDocument();
    expect(screen.queryByText("월요일 조식")).not.toBeInTheDocument();
    expect(screen.queryByText("목요일 중식")).not.toBeInTheDocument();
    expect(screen.queryByText(/2026-10-/)).not.toBeInTheDocument();
  });

  it.each(["ko", "en"] as const)("distinguishes a missing week from a failed refresh and recovers on retry (%s)", async (locale) => {
    const copy = getDictionary(locale);
    const replies = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", replies);
    renderMenu("2026-10-19", locale, true, undefined, { menu, fetchedAt: Date.now() });
    expect(screen.getByText(copy.pages.cafeteria.studentRestaurant.empty)).toBeInTheDocument();
    expect(screen.queryByText("2026-10-15")).not.toBeInTheDocument();
    const contact = screen.getByRole("link", { name: /02-3399-3416/ });
    expect(contact).toHaveAttribute("href", "tel:0233993416");
    expect(contact).toHaveClass("min-h-12");
    fireEvent.click(screen.getByRole("button", { name: copy.home.overview.refresh }));
    expect(await screen.findByRole("alert")).toHaveTextContent(copy.pages.cafeteria.studentRestaurant.errorMessage);
    expect(screen.queryByText(copy.pages.cafeteria.studentRestaurant.empty)).not.toBeInTheDocument();
    expect(screen.queryByText("목요일 중식")).not.toBeInTheDocument();
    replies.mockResolvedValue(Response.json({
      ...menu, days: [{ ...menu.days[0], date: "2026-10-19", lunch: ["Fresh lunch"] }],
    }));
    const retry = screen.getByRole("button", { name: copy.home.dashboard.retry });
    expect(retry).toHaveClass("ui-button-secondary");
    fireEvent.click(retry);
    expect(await screen.findByText("Fresh lunch")).toBeInTheDocument();
    expect(screen.queryByText(copy.pages.cafeteria.studentRestaurant.empty)).not.toBeInTheDocument();
    expect(screen.getByText(copy.pages.cafeteria.studentRestaurant.extractionNote)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /02-3399-3416/ })).not.toBeInTheDocument();
  });

  it("rechecks the expired production week in five minutes, then restores the normal interval", async () => {
    const stale = { ...menu, weekStart: "2026-10-05", days: [{ ...menu.days[1], date: "2026-10-09" }] };
    const replies = mockJson(menu);
    vi.stubGlobal("fetch", replies);
    vi.useFakeTimers();
    focusManager.setFocused(true);
    try {
      renderMenu("2026-10-15", "ko", true, undefined, { menu: stale, fetchedAt: Date.now() });
      expect(screen.getByText(text.empty)).toBeInTheDocument();
      await act(async () => { await vi.advanceTimersByTimeAsync(299_999); });
      expect(replies).not.toHaveBeenCalled();
      await act(async () => { await vi.advanceTimersByTimeAsync(101); });
      expect(screen.getByText("목요일 중식")).toBeInTheDocument();
      await act(async () => { await vi.advanceTimersByTimeAsync(5 * 60_000); });
      expect(replies).toHaveBeenCalledTimes(1);
    } finally {
      focusManager.setFocused(undefined);
      vi.useRealTimers();
    }
  });

  it("keeps earlier days from this week visible when today's menu is missing", async () => {
    renderMenu("2026-10-16");
    expect(await screen.findByText("월요일 조식")).toBeInTheDocument();
    expect(screen.getByText("목요일 중식")).toBeInTheDocument();
    const today = screen.getByRole("region", { name: cafeteriaText.todayMenu });
    expect(within(today).getByText(cafeteriaText.missingToday)).toBeInTheDocument();
    expect(within(today).queryByText("목요일 중식")).not.toBeInTheDocument();
    expect(screen.queryByText(text.empty)).not.toBeInTheDocument();
  });

  it("hides a future week's stored menus until that week starts", async () => {
    renderMenu("2026-10-09");
    expect(await screen.findByText(text.upcomingTitle)).toBeInTheDocument();
    const today = screen.getByRole("region", { name: cafeteriaText.todayMenu });
    expect(within(today).getByText(text.upcomingMessage)).toBeInTheDocument();
    expect(screen.queryByText(cafeteriaText.missingToday)).not.toBeInTheDocument();
    expect(screen.queryByText("월요일 조식")).not.toBeInTheDocument();
    expect(screen.queryByText("목요일 중식")).not.toBeInTheDocument();
    expect(screen.queryByText(text.empty)).not.toBeInTheDocument();
  });

  it.each([
    ["2026-10-15", "월요일 조식", "다음 주 조식"],
    ["2026-10-17", "다음 주 조식", "월요일 조식"],
    ["2026-10-18", "다음 주 조식", "월요일 조식"],
    ["2026-10-19", "다음 주 조식", "월요일 조식"],
  ])("shows only the display week from the same two-week publication on %s", async (today, visibleMeal, hiddenMeal) => {
    vi.stubGlobal("fetch", mockJson({
      ...menu, days: [...menu.days, { date: "2026-10-19", breakfast: ["다음 주 조식"], lunch: [], dinner: null }],
    }));
    renderMenu(today);
    expect(await screen.findByText(visibleMeal)).toBeInTheDocument();
    expect(screen.queryByText(hiddenMeal)).not.toBeInTheDocument();
    expect(screen.queryByText(text.empty)).not.toBeInTheDocument();
    expect(screen.queryByText(text.upcomingTitle)).not.toBeInTheDocument();
  });

  it("shows a next-week-only publication on Sunday and uses the weekend notice above it", async () => {
    vi.stubGlobal("fetch", mockJson({
      ...menu, weekStart: "2026-10-19", days: [
        { date: "2026-10-19", breakfast: ["다음 주 조식"], lunch: [], dinner: null },
      ],
    }));
    renderMenu("2026-10-18");

    expect(await screen.findByText("다음 주 조식")).toBeInTheDocument();
    expect(screen.getByText(cafeteriaText.weekendMessage)).toBeInTheDocument();
    expect(screen.queryByText(cafeteriaText.missingToday)).not.toBeInTheDocument();
    expect(screen.queryByText(text.upcomingTitle)).not.toBeInTheDocument();
    expect(screen.queryByText(text.empty)).not.toBeInTheDocument();
  });

  it("keeps this week's menu on Saturday when next week's menu has not arrived", async () => {
    renderMenu("2026-10-17");

    expect(await screen.findByText("월요일 조식")).toBeInTheDocument();
    expect(screen.getByText(cafeteriaText.weekendMessage)).toBeInTheDocument();
    expect(screen.queryByText(text.empty)).not.toBeInTheDocument();
  });

  it("hides Sunday from today and the weekly menu while keeping weekday menus", async () => {
    vi.stubGlobal("fetch", mockJson({
      ...menu,
      days: [...menu.days, {
        date: "2026-10-18", breakfast: ["일요일 조식"], lunch: [], dinner: null,
      }],
    }));
    renderMenu("2026-10-18");
    expect(await screen.findByText("월요일 조식")).toBeInTheDocument();
    expect(screen.getByText(cafeteriaText.weekendMessage)).toBeInTheDocument();
    expect(screen.queryByText("일요일 조식")).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: cafeteriaText.weeklyMenu })).queryByRole("heading", { name: /일요일.*2026-10-18/ })).not.toBeInTheDocument();
    expect(screen.queryByText(text.empty)).not.toBeInTheDocument();
  });

  it("shows the weekend notice while previewing only next week's weekdays below", async () => {
    vi.stubGlobal("fetch", mockJson({
      ...menu,
      days: [...menu.days,
        { date: "2026-10-18", breakfast: ["일요일 조식"], lunch: [], dinner: null },
        { date: "2026-10-19", breakfast: ["다음 주 조식"], lunch: [], dinner: null },
      ],
    }));
    renderMenu("2026-10-18");

    const today = screen.getByRole("region", { name: cafeteriaText.todayMenu });
    expect(within(today).getByText(cafeteriaText.weekendMessage)).toBeInTheDocument();
    const weekly = screen.getByRole("region", { name: cafeteriaText.weeklyMenu });
    expect(await within(weekly).findByText("다음 주 조식")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: text.title })).toHaveAttribute("data-has-today-menu", "false");
    expect(screen.getByText(cafeteriaText.operationHours)).toBeVisible();
    expect(within(weekly).queryByText("일요일 조식")).not.toBeInTheDocument();
    expect(screen.queryByText("월요일 조식")).not.toBeInTheDocument();
  });

  it("distinguishes a published empty menu from a fetch failure", async () => {
    vi.stubGlobal("fetch", mockJson({ ...menu, days: [] }));
    renderMenu();
    expect(await screen.findByText(text.empty)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: text.title })).toHaveAttribute("data-has-today-menu", "false");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("reports failed fetches and retries without inventing an analysis failure", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("Network failure"));
    vi.stubGlobal("fetch", fetchMock);
    renderMenu();
    expect(await screen.findByRole("alert")).toHaveTextContent(text.errorTitle);
    expect(screen.queryByRole("heading", { name: cafeteriaText.weeklyMenu })).not.toBeInTheDocument();
    fetchMock.mockResolvedValue({ ok: true, json: async () => menu });
    fireEvent.click(screen.getByRole("button", { name: getDictionary("ko").home.dashboard.retry }));
    expect(await screen.findByText("목요일 중식")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: cafeteriaText.weeklyMenu })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("rejects invalid public data", async () => {
    vi.stubGlobal("fetch", mockJson({ ...menu, days: [{ date: "2026-10-15", lunch: ["불완전한 식단"] }] }));
    renderMenu();
    expect(await screen.findByRole("alert")).toHaveTextContent(text.errorTitle);
    expect(screen.queryByText("불완전한 식단")).not.toBeInTheDocument();
  });

  it("does not fetch when the public URL is not configured", () => {
    vi.stubEnv("NEXT_PUBLIC_CAFETERIA_JSON_URL", "");
    renderMenu();
    expect(screen.getByText(text.notConfigured)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: cafeteriaText.weeklyMenu })).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(["", "https://retired.example/unused"])("loads Firebase menu without a usable legacy URL (%s)", async (url) => {
    vi.stubEnv("NEXT_PUBLIC_CAFETERIA_JSON_URL", url);
    renderMenu("2026-10-15", "ko", true);
    expect(await screen.findByText("목요일 중식")).toBeInTheDocument();
    expect(screen.queryByText(text.notConfigured)).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/public-data/student-restaurant-1.json", expect.objectContaining({ credentials: "omit", redirect: "error" }));
  });

  it("hides the older Firebase fallback and refreshes it after one minute", async () => {
    const older = {
      ...menu, weekStart: "2026-10-05",
      days: [{ date: "2026-10-08", breakfast: [], lunch: ["이전 주 식단"], dinner: [] }],
    };
    const replies = vi.fn()
      .mockResolvedValueOnce(Response.json(older, { headers: { "X-Public-Data-Source": "bundled-fallback" } }))
      .mockImplementation(() => Promise.resolve(Response.json(menu, { headers: { "X-Public-Data-Source": "firebase-storage" } })));
    vi.stubGlobal("fetch", replies);
    vi.useFakeTimers();
    focusManager.setFocused(true);
    try {
      renderMenu("2026-10-15", "ko", true);
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(screen.getByText(text.empty)).toBeInTheDocument();
      expect(screen.queryByText("이전 주 식단")).not.toBeInTheDocument();
      expect(screen.queryByText("목요일 중식")).not.toBeInTheDocument();
      expect(replies).toHaveBeenCalledTimes(1);
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(replies).toHaveBeenCalledTimes(2);
      expect(screen.getByText("목요일 중식")).toBeInTheDocument();
      expect(screen.queryByText(text.empty)).not.toBeInTheDocument();
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(replies).toHaveBeenCalledTimes(2);
    } finally {
      focusManager.setFocused(undefined);
      vi.useRealTimers();
    }
  });

  it("refetches a cached Firebase fallback on re-entry after one minute", async () => {
    const replies = vi.fn()
      .mockResolvedValueOnce(Response.json(menu, { headers: { "X-Public-Data-Source": "bundled-fallback" } }))
      .mockImplementation(() => Promise.resolve(Response.json(menu, { headers: { "X-Public-Data-Source": "firebase-storage" } })));
    vi.stubGlobal("fetch", replies);
    vi.useFakeTimers();
    try {
      const first = renderMenu("2026-10-15", "ko", true);
      const client = clients.at(-1)!;
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(screen.getByText("목요일 중식")).toBeInTheDocument();
      first.unmount();

      await act(async () => { await vi.advanceTimersByTimeAsync(59_000); });
      const early = renderMenu("2026-10-15", "ko", true, client);
      expect(replies).toHaveBeenCalledTimes(1);
      early.unmount();

      await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
      const recovered = renderMenu("2026-10-15", "ko", true, client);
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(replies).toHaveBeenCalledTimes(2);
      recovered.unmount();

      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      renderMenu("2026-10-15", "ko", true, client);
      expect(replies).toHaveBeenCalledTimes(2);
      expect(screen.getByText("목요일 중식")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps early revalidation for the initial Firebase fallback", async () => {
    const replies = mockJson(menu);
    vi.stubGlobal("fetch", replies);
    vi.useFakeTimers();
    focusManager.setFocused(true);
    try {
      renderMenu("2026-10-15", "ko", true, undefined, {
        menu: { ...menu, firebaseFallback: true },
        fetchedAt: Date.now(),
      });
      expect(screen.getByText("목요일 중식")).toBeInTheDocument();
      expect(replies).not.toHaveBeenCalled();
      await act(async () => { await vi.advanceTimersByTimeAsync(60_100); });
      expect(replies).toHaveBeenCalledTimes(1);
    } finally {
      focusManager.setFocused(undefined);
      vi.useRealTimers();
    }
  });

  it.each([
    { backend: "Firebase", firebase: true, source: "firebase-storage" },
    { backend: "legacy Pages", firebase: false, source: "bundled-fallback" },
  ])("keeps the healthy $backend menu on a 30-minute cycle", async ({ firebase, source }) => {
    const replies = vi.fn().mockImplementation(() => Promise.resolve(Response.json(menu, { headers: { "X-Public-Data-Source": source } })));
    vi.stubGlobal("fetch", replies);
    vi.useFakeTimers();
    focusManager.setFocused(true);
    try {
      renderMenu("2026-10-15", "ko", firebase);
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(screen.getByText("목요일 중식")).toBeInTheDocument();
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(replies).toHaveBeenCalledTimes(1);
      await act(async () => { await vi.advanceTimersByTimeAsync(29 * 60_000); });
      expect(replies).toHaveBeenCalledTimes(2);
    } finally {
      focusManager.setFocused(undefined);
      vi.useRealTimers();
    }
  });

  it("keeps retry available if Firebase is configured but unavailable without a legacy URL", async () => {
    vi.stubEnv("NEXT_PUBLIC_CAFETERIA_JSON_URL", "");
    const fetchMock = vi.fn().mockRejectedValue(new Error("unavailable"));
    vi.stubGlobal("fetch", fetchMock);
    renderMenu("2026-10-15", "ko", true);
    expect(await screen.findByRole("alert")).toHaveTextContent(text.errorTitle);
    expect(screen.queryByText(text.notConfigured)).not.toBeInTheDocument();
    fetchMock.mockImplementation(async () => Response.json(menu, { headers: { "X-Public-Data-Source": "firebase-storage" } }));
    fireEvent.click(screen.getByRole("button", { name: getDictionary("ko").home.dashboard.retry }));
    expect(await screen.findByText("목요일 중식")).toBeInTheDocument();
  });

  it.each([
    "http://example.github.io/cafeteria/student-restaurant-1.json",
    "https://example.github.io/private-endpoint",
    `${publicUrl}?token=example`,
    "https://name:password@example.github.io/cafeteria/student-restaurant-1.json",
  ])("rejects an unsafe or incorrect public JSON URL without requesting it (%s)", async (url) => {
    vi.stubEnv("NEXT_PUBLIC_CAFETERIA_JSON_URL", url);
    renderMenu();
    expect(await screen.findByRole("alert")).toHaveTextContent(text.errorTitle);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("uses English labels for the cafeteria and both menu sections", async () => {
    renderMenu("2026-10-15", "en");
    expect(await screen.findByText("목요일 중식")).toBeInTheDocument();
    const english = getDictionary("en").pages.cafeteria;
    expect(screen.getByRole("region", { name: english.studentRestaurant.title })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: english.todayMenu })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: english.weeklyMenu })).toBeInTheDocument();
    expect(screen.getByText("Menu unavailable")).toBeInTheDocument();
  });
});
