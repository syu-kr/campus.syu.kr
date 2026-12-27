import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClientLocaleProvider } from "@/app/components/LocaleContext";
import type { ShuttleServiceData } from "@/app/campus/bus-info/preview/service-data";
import { getDictionary, type Locale } from "@/lib/i18n";
import type { PublicHolidaySnapshot } from "@/types";
import { homeNoticeSeeds } from "@/lib/server/home-notices";
import { HomePageClient } from "./HomePageClient";
import { HomeSearchBar } from "./HomeSearchBar";

const weatherApi = vi.hoisted(() => ({ fetchWeather: vi.fn() }));
vi.mock("@/lib/weather", () => ({ fetchWeather: weatherApi.fetchWeather, WEATHER_REFRESH_INTERVAL_MS: 300_000 }));
const cachedWeather = {
  temperature: 14, skyCondition: 4, precipitation: 0, windSpeed: 1,
  time: "2026-10-19 09:00", latitude: 37.64, longitude: 127.11, gridX: 61, gridY: 128,
  source: "KMA", timestamp: "2026-10-19T09:00:00+09:00", stale: false, sourceStatus: "fresh",
};

const api = vi.hoisted(() => ({
  fetchAnnouncementSummary: vi.fn(),
  fetchAnnouncements: vi.fn(),
  fetchAcademicSchedules: vi.fn(),
  fetchPublicHolidays: vi.fn(),
  fetchCafeteriaSnapshot: vi.fn(),
  fetchShuttleBuses: vi.fn(),
  fetchShuttleSpecialPeriods: vi.fn(),
  searchAll: vi.fn(),
}));
const navigation = vi.hoisted(() => ({
  push: vi.fn(), pathname: "/", params: new URLSearchParams(),
}));
const fetchServiceNotices = vi.hoisted(() => vi.fn());
const fetchShuttleSchedule = vi.hoisted(() => vi.fn());
vi.mock("@/app/campus/bus-info/preview/public-schedule-query", async importOriginal => ({
  publicShuttleScheduleQuery: { ...(await importOriginal<typeof import("@/app/campus/bus-info/preview/public-schedule-query")>()).publicShuttleScheduleQuery, queryFn: fetchShuttleSchedule },
}));
vi.mock("@/lib/api", () => api);
vi.mock("@/lib/fetch-json", () => ({ fetchJson: fetchServiceNotices }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navigation.push }),
  usePathname: () => navigation.pathname,
  useSearchParams: () => navigation.params,
}));
vi.mock("@/lib/home", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/home")>(),
  getKoreaNow: () => new Date("2026-10-19T00:00:00.000Z"),
}));

const holidays: PublicHolidaySnapshot = {
  schemaVersion: 1, sourceUrl: "https://www.data.go.kr/data/15012690/openapi.do",
  lastSuccessAt: "2026-10-19T00:00:00.000Z", years: [2026],
  holidays: [{ date: "2026-10-19", names: ["검증 공휴일"] }],
};
const shuttleSchedule: ShuttleServiceData = {
  buses: [], specialPeriods: { specialPeriods: [], semesterPeriods: [], vacationPeriods: [] }, holidays,
  source: "firebase-storage", version: "test", nowISO: "2026-10-19T00:00:00.000Z",
};
let client: QueryClient;

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-10-19T00:00:00.000Z"));
  sessionStorage.clear();
  weatherApi.fetchWeather.mockReset().mockResolvedValue(cachedWeather);
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  client.setQueryData(["weather"], cachedWeather);
  Object.values(api).forEach((reader) => reader.mockReset().mockResolvedValue([]));
  api.fetchAnnouncements.mockResolvedValue({ items: [], sources: [] });
  api.fetchAnnouncementSummary.mockResolvedValue({ items: [], sources: [] });
  api.fetchPublicHolidays.mockResolvedValue(holidays);
  api.fetchCafeteriaSnapshot.mockResolvedValue({ menus: [], checkedAt: null, stale: true });
  api.fetchShuttleSpecialPeriods.mockResolvedValue({ specialPeriods: [], semesterPeriods: [], vacationPeriods: [] });
  api.searchAll.mockResolvedValue({ items: [], failedSources: [] });
  fetchServiceNotices.mockReset().mockResolvedValue([]);
  fetchShuttleSchedule.mockReset().mockResolvedValue(shuttleSchedule);
  navigation.push.mockReset();
  navigation.params = new URLSearchParams();
});

afterEach(() => {
  client.clear();
});

function renderHome(locale: Locale, seeds = homeNoticeSeeds([], [])) {
  navigation.pathname = locale === "en" ? "/en" : "/";
  render(
    <ClientLocaleProvider locale={locale} dictionary={getDictionary(locale)}>
      <QueryClientProvider client={client}>
        <HomeSearchBar />
        <HomePageClient {...seeds}
          initialSchedules={[]} initialPublicHolidays={holidays}
          initialNowIso="2026-10-19T00:00:00.000Z"
          initialOverviewData={{ cafeteria: { menus: [], checkedAt: null, stale: true }, shuttleSchedule }} />
      </QueryClientProvider>
    </ClientLocaleProvider>,
  );
}

describe.each(["ko", "en"] as const)("home layout and data for %s", (locale) => {
  it("keeps tab navigation local and accepts full refreshed feeds after compact server seeds", async () => {
    const announcements = Array.from({ length: 12 }, (_, i) => ({
      id: "notice-" + i, title: "Campus " + i, date: "2026.10.18", content: "", author: "SYU",
      isImportant: false, category: "academic" as const,
    }));
    const services = Array.from({ length: 12 }, (_, i) => ({
      id: String(i), slug: "service-" + i, title: (locale === "ko" ? "서비스 " : "Service ") + i, lang: locale,
      date: "2026-10-01", author: "SYU", excerpt: "Summary " + i,
    }));
    const labels = getDictionary(locale).home.notices;
    renderHome(locale, homeNoticeSeeds(announcements, services));
    expect(screen.getByText("Campus 0")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: labels.service }));
    expect(screen.getByText(services[2].title)).toHaveAttribute("lang", locale);
    expect(screen.queryByText(services[3].title)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: labels.all }));
    expect(api.fetchAnnouncementSummary).not.toHaveBeenCalled();
    expect(fetchServiceNotices).not.toHaveBeenCalled();
    api.fetchAnnouncementSummary.mockResolvedValue({ items: announcements });
    fetchServiceNotices.mockResolvedValue(services.map((item, i) =>
      i === 11 ? { ...item, date: "2026-10-19" } : item));
    await act(async () => { await Promise.all(["serviceNotices", "announcements"].map(key =>
      client.invalidateQueries({ queryKey: [key] }))); });
    expect(await screen.findByText(services[11].title)).toHaveAttribute("lang", locale);
    expect(client.getQueryData(["announcements", undefined])).toEqual({ items: announcements });
    expect(client.getQueryData(["serviceNotices", locale])).toHaveLength(12);
  });

  it("renders the M3 overview before shortcuts and refreshes the displayed actual data sources", async () => {
    renderHome(locale);
    const dictionary = getDictionary(locale);
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      dictionary.home.overview.mealTitle,
      dictionary.home.dashboard.todaySchedules,
      dictionary.home.overview.busTitle,
      dictionary.home.frequentMenuTitle,
      dictionary.home.notices.title,
      dictionary.home.relatedLinksTitle,
    ]);
    const prefix = locale === "en" ? "/en" : "";
    for (const [title, path] of [
      [dictionary.home.overview.mealTitle, "/campus/cafeteria"],
      [dictionary.home.dashboard.todaySchedules, "/academic/schedule"],
      [dictionary.home.overview.busTitle, "/campus/bus-info"],
    ]) {
      expect(screen.getByRole("heading", { name: title }).closest("a")).toHaveAttribute("href", prefix + path);
    }
    expect(screen.getByRole("link", { name: dictionary.home.menu.cafeteria })).toHaveAttribute("href", `${prefix}/campus/cafeteria`);
    screen.getAllByRole("link", { name: dictionary.home.menu.bus }).forEach((link) => expect(link).toHaveAttribute("href", `${prefix}/campus/bus-info`));
    expect(screen.getByRole("heading", { name: "검증 공휴일" })).toBeInTheDocument();
    expect(client.getQueryCache().findAll({ type: "active" }).map((query) => query.queryKey[0]).sort()).toEqual([
      "announcements", "cafeteria-weekly-snapshot", "public-holidays", "public-shuttle-schedule", "schedules", "serviceNotices", "weather",
    ]);

    expect(screen.queryByRole("button", { name: dictionary.home.overview.refresh })).not.toBeInTheDocument();
    expect(weatherApi.fetchWeather).not.toHaveBeenCalled();
    await act(async () => { await client.invalidateQueries(); });
    expect(weatherApi.fetchWeather).toHaveBeenCalledOnce();
    expect(api.fetchAnnouncementSummary).toHaveBeenCalledOnce();
    expect(fetchServiceNotices).toHaveBeenCalledOnce();
    expect(api.fetchAcademicSchedules).toHaveBeenCalledOnce();
    expect(api.fetchPublicHolidays).toHaveBeenCalledOnce();
    expect(api.fetchCafeteriaSnapshot).toHaveBeenCalledOnce();
    expect(fetchShuttleSchedule).toHaveBeenCalledOnce();
    expect(api.searchAll).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: dictionary.home.notices.academic }));
    await waitFor(() => expect(api.fetchAnnouncements).toHaveBeenCalledWith("academic", expect.any(AbortSignal)));
    fireEvent.click(screen.getByRole("button", { name: dictionary.home.notices.service }));
    expect(screen.getByRole("button", { name: dictionary.home.notices.service })).toHaveAttribute("aria-pressed", "true");
  });

  it("preserves search, clearing, locale and unrelated query parameters", async () => {
    navigation.params = new URLSearchParams("search=library&from=shortcut");
    renderHome(locale);
    const dictionary = getDictionary(locale);
    const input = screen.getByRole("textbox", { name: dictionary.search.label });
    expect(input).toHaveValue("library");
    await waitFor(() => expect(api.searchAll).toHaveBeenCalledWith("library", expect.any(AbortSignal)));
    expect(screen.queryByRole("heading", { name: dictionary.home.frequentMenuTitle })).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: "  bus  " } });
    fireEvent.submit(screen.getByRole("search"));
    expect(navigation.push).toHaveBeenLastCalledWith(`${navigation.pathname}?search=bus&from=shortcut`);
    fireEvent.click(screen.getByRole("button", { name: dictionary.search.resetToHome }));
    expect(navigation.push).toHaveBeenLastCalledWith(`${navigation.pathname}?from=shortcut`);
  });

  it("puts matching services before source results without a contradictory empty state", async () => {
    navigation.params = new URLSearchParams("search=시간표");
    renderHome(locale);
    const dictionary = getDictionary(locale);
    await waitFor(() => expect(api.searchAll).toHaveBeenCalledWith("시간표", expect.any(AbortSignal)));
    const services = screen.getByRole("heading", { name: dictionary.m3.serviceSearch }).closest("section")!;
    expect(services).toHaveClass("m3-service-results");
    expect(services.querySelector("a")).toHaveAttribute("href", locale === "en" ? "/en/academic/timetable" : "/academic/timetable");
    expect(screen.queryByRole("heading", { name: dictionary.search.noResultsTitle })).not.toBeInTheDocument();
  });
  it("announces search loading without disabling clearing and removes busy status after completion", async () => {
    let finishSearch!: (result: { items: never[]; failedSources: never[] }) => void;
    api.searchAll.mockReturnValue(new Promise((resolve) => { finishSearch = resolve; }));
    navigation.params = new URLSearchParams("search=unmatched-query");
    renderHome(locale);
    const dictionary = getDictionary(locale);

    const status = screen.getByRole("status");
    const results = status.closest("[data-search-return-results]");
    expect(results).toHaveAttribute("data-search-return-results", "loading");
    expect(results).not.toHaveAttribute("data-search-empty");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveTextContent(dictionary.errorBoundary.loading);
    expect(screen.getByRole("button", { name: dictionary.search.clear })).toBeEnabled();

    await act(async () => { finishSearch({ items: [], failedSources: [] }); });
    expect(await screen.findByRole("heading", { name: dictionary.search.noResultsTitle })).toBeInTheDocument();
    expect(results).toHaveAttribute("data-search-return-results", "ready");
    expect(results).toHaveAttribute("data-search-empty", "true");
    expect(screen.getByRole("button", { name: dictionary.search.resetToHome })).toBeEnabled();
    expect(screen.queryByRole("button", { name: locale === "ko" ? "검색 취소" : "Cancel search" })).not.toBeInTheDocument();
    expect(results).not.toHaveClass("min-h-svh");
    expect(screen.getByText(dictionary.search.noResultsMessage)).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: dictionary.search.label })).toHaveValue("unmatched-query");
  });
});

it.each(["ko", "en"] as const)("displays refreshed notices without collection metadata in %s", async (locale) => {
  const notice = {
    id: "uisp-refresh", title: "Refreshed notice", content: "", category: "uisp",
    date: "2026-10-19", author: "", isImportant: false,
  };
  api.fetchAnnouncementSummary.mockResolvedValue({
    items: [notice],
    sources: [{ category: "uisp", status: "stale", lastSuccessAt: "2026-10-18T23:00:00Z" }],
  });
  renderHome(locale);
  await act(async () => { await client.invalidateQueries({ queryKey: ["announcements"] }); });
  expect(await screen.findByText(notice.title)).toBeInTheDocument();
  expect(screen.queryByText(/수집 상태|수집 지연|collection status|collection delayed/i)).not.toBeInTheDocument();
});
