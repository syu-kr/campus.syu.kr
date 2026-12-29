import type { ComponentProps } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchWeather, WEATHER_REFRESH_INTERVAL_MS, type WeatherData } from "@/lib/weather";
import { getDictionary } from "@/lib/i18n";
import { Header } from "./Header";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("next/link", () => ({
  default: ({ prefetch, ...props }: ComponentProps<"a"> & { prefetch?: boolean }) => { void prefetch; return <a {...props} />; },
  useLinkStatus: () => ({ pending: false }),
}));
vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} /> }));
vi.mock("@/lib/weather", () => ({ fetchWeather: vi.fn(), WEATHER_REFRESH_INTERVAL_MS: 300_000 }));

const weather: WeatherData = {
  temperature: 20, skyCondition: 1, precipitation: 0, windSpeed: 1,
  time: "2026-10-05 09:00", latitude: 37.64, longitude: 127.11,
  gridX: 61, gridY: 128, source: "KMA", timestamp: "2026-10-05T09:00:00+09:00",
  stale: false, sourceStatus: "fresh",
};
const text = getDictionary("ko");
const fetchMock = vi.mocked(fetchWeather);
let queryClient: QueryClient;

beforeAll(async () => {
  // Warm the dynamic modal chunk under real timers so fake setTimeout never blocks module loading.
  await import("./WeatherModal");
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
  queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  fetchMock.mockReset();
});
afterEach(() => { queryClient.clear(); vi.useRealTimers(); });

async function flushWeatherUpdate(elapsed = 0) {
  // Include the next timer tick when React Query notifies its observers.
  await act(() => vi.advanceTimersByTimeAsync(elapsed + 1));
}

describe("Header weather query", () => {
  it("shares one refreshed snapshot with the responsive widget and the open modal, keeping stale data usable when refresh fails", async () => {
    let resolveWeather!: (value: WeatherData) => void;
    fetchMock.mockReturnValueOnce(new Promise<WeatherData>(resolve => { resolveWeather = resolve; }));
    render(<QueryClientProvider client={queryClient}><Header /></QueryClientProvider>);
    expect(screen.getByText("--°C")).toBeInTheDocument();
    resolveWeather(weather);
    await flushWeatherUpdate();
    expect(fetchMock).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: /날씨: 20°C/ }));
    // WeatherModal is preloaded in beforeAll; flushWeatherUpdate drains dynamic() microtasks without dynamicImportSettled's setTimeout poll.
    await flushWeatherUpdate();
    const dialog = screen.getByRole("dialog", { name: text.weather.label });
    expect(dialog).toHaveAccessibleDescription(`20°C ${text.weather.clear}`);
    expect(within(dialog).getByText("20°C")).toBeInTheDocument();
    expect(within(dialog).getByText(text.weather.clear)).toBeInTheDocument();
    const source = within(dialog).getByRole("link", { name: text.weather.sourceCredit });
    expect(source).toHaveAttribute("href", "https://www.data.go.kr/data/15084084/openapi.do");
    expect(source).toHaveClass("min-h-12");
    expect(fetchMock).toHaveBeenCalledOnce();

    fetchMock.mockResolvedValueOnce({ ...weather, temperature: 23 });
    await flushWeatherUpdate(WEATHER_REFRESH_INTERVAL_MS);
    expect(screen.getAllByRole("button", { name: /날씨: 23°C/ })).toHaveLength(1);
    expect(within(screen.getByRole("dialog", { name: text.weather.label })).getByText("23°C")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockRejectedValueOnce(new Error("Upstream unavailable"));
    await flushWeatherUpdate(WEATHER_REFRESH_INTERVAL_MS);
    expect(screen.getByText(text.liveData.statuses.error)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /날씨: 23°C/ })).toHaveLength(1);
    expect(screen.getAllByText(text.liveData.statuses.stale)).toHaveLength(1);
    fetchMock.mockResolvedValueOnce({ ...weather, temperature: 25 });
    fireEvent.click(within(screen.getByRole("dialog", { name: text.weather.label })).getByRole("button", { name: text.home.dashboard.retry }));
    await flushWeatherUpdate();
    expect(screen.getAllByRole("button", { name: /날씨: 25°C/ })).toHaveLength(1);
    expect(screen.queryByText(text.liveData.statuses.error)).not.toBeInTheDocument();
    expect(screen.queryByText(text.liveData.statuses.stale)).not.toBeInTheDocument();
  });

  it("lets an initial failure retry without reloading the page", async () => {
    fetchMock.mockRejectedValueOnce(new Error("Offline"));
    render(<QueryClientProvider client={queryClient}><Header /></QueryClientProvider>);
    await flushWeatherUpdate();
    const retries = screen.getAllByRole("button", { name: `${text.weather.label}: ${text.home.dashboard.retry}` });
    expect(fetchMock).toHaveBeenCalledOnce();
    fetchMock.mockResolvedValueOnce(weather);
    fireEvent.click(retries[0]);
    await flushWeatherUpdate();
    expect(screen.getAllByRole("button", { name: /날씨: 20°C/ })).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
