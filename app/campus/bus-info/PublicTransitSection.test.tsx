import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchJson } from "@/lib/fetch-json";
import { getDictionary } from "@/lib/i18n";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import PublicTransitSection from "./PublicTransitSection";

vi.mock(import("@/lib/fetch-json"), async (importOriginal) => ({
  ...await importOriginal(),
  fetchJson: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/campus/bus-info",
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

function transitPayload(minutes: number | null) {
  return {
    success: true,
    source: "public-transit-arrivals",
    sourceStatus: "fresh",
    stale: false,
    timestamp: "2026-10-04T01:00:00Z",
    data: [{
      stop: { id: "jungmun-up", direction: "up" },
      lastUpdated: "2026-10-04T01:00:00Z",
      arrivals: minutes === null ? [] : [{
        routeId: "route-200",
        routeName: "200",
        predictTime1: minutes,
        arrivalMsg1: `${minutes}분`,
        arrivalMsg2: "",
        isLow1: false,
        isLow2: false,
      }],
    }],
  };
}

let client: QueryClient;

beforeEach(() => {
  window.history.replaceState(null, "", "/campus/bus-info?tab=public-transit&lang=en");
  vi.useFakeTimers();
  vi.mocked(fetchJson).mockReset();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
  client.clear();
  vi.useRealTimers();
});

async function openBusDetail(locale: "ko" | "en" = "ko") {
  render(
    <QueryClientProvider client={client}>
      <LocaleProvider locale={locale}><PublicTransitSection /></LocaleProvider>
    </QueryClientProvider>,
  );
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  const trigger = screen.getByRole("button", { name: /^200 / });
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

describe("public transit details", () => {
  const validStop = transitPayload(5).data[0];
  it.each([
    ["ko", "1정거장 전", "13분 후", "다음: 12정거장 전", "25분 후"],
    ["en", "1 stop away", "13 min later", "Next: 12 stops away", "25 min later"],
  ] as const)("keeps stop counts and arrival times intact on the route card and in details (%s)", async (locale, stop, time, nextStop, nextTime) => {
    const payload = transitPayload(13);
    Object.assign(payload.data[0].arrivals[0], { locationNo1: 1, locationNo2: 12, predictTime2: 25 });
    vi.mocked(fetchJson).mockResolvedValue(payload);
    const card = await openBusDetail(locale);
    for (const value of [stop, time, nextStop, nextTime]) {
      expect(within(card).getByText(value)).toHaveClass("whitespace-nowrap");
    }
    expect(card).not.toHaveTextContent("|");
    expect(card).not.toHaveClass("border-l-4");
    expect(within(screen.getByRole("dialog")).getByText(stop)).toBeVisible();
  });

  it("keeps long directions and arrival times outside the route and crowding row", async () => {
    const payload = transitPayload(5);
    const labelEn = "Toward Guri Station / Lotte Department Store";
    Object.assign(payload.data[0].arrivals[0], {
      destination: { labelKo: "구리역·롯데백화점 방면", labelEn },
      crowded1: 2,
      isLow1: true,
    });
    vi.mocked(fetchJson).mockResolvedValue(payload);
    const card = await openBusDetail("en");
    const direction = within(card).getByText(labelEn);
    expect(direction).toHaveClass("wrap-anywhere");
    expect(direction).not.toHaveClass("truncate");
    expect(direction.parentElement).toBe(card);
    expect(within(card).getByText("5 min later").closest("p")?.parentElement).toBe(card);
    expect(direction.previousElementSibling).toHaveTextContent(getDictionary("en").pages.busInfo.crowded);
  });

  it("keeps the unavailable route distinct without showing an arrival estimate", async () => {
    vi.mocked(fetchJson).mockResolvedValue(transitPayload(0));
    const card = await openBusDetail("en");
    expect(card).toHaveClass("transit-no-info");
    expect(card).not.toHaveClass("border-l-4");
    expect(card).toHaveTextContent(getDictionary("en").pages.busInfo.noArrivalInfo);
    expect(card).not.toHaveTextContent("min later");
  });

  it.each([
    ["ko", ["4정거장 전", "6분", "12정거장 전", "17분"]],
    ["en", ["4 stops away", "6 min", "12 stops away", "17 min"]],
  ] as const)("keeps both arrival units together and restores focus after the secondary close action (%s)", async (locale, estimates) => {
    const payload = transitPayload(6);
    Object.assign(payload.data[0].arrivals[0], { locationNo1: 4, locationNo2: 12, predictTime2: 17 });
    vi.mocked(fetchJson).mockResolvedValue(payload);
    const trigger = await openBusDetail(locale);
    const dialog = screen.getByRole("dialog");
    const copy = getDictionary(locale);
    expect(within(dialog).getByRole("button", { name: copy.labels.closeModal })).toHaveFocus();
    for (const estimate of estimates) {
      expect(within(dialog).getByText(estimate)).toHaveClass("whitespace-nowrap");
    }
    expect(dialog).not.toHaveTextContent("|");
    const close = within(dialog).getByRole("button", { name: copy.pages.busInfo.close });
    expect(close).toHaveClass("ui-button-secondary");
    fireEvent.click(close);
    expect(dialog).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it.each([
    ["absent list", undefined],
    ["non-array", {}],
    ["missing stop", [{}]],
    ["missing stop ID", [{ ...validStop, stop: { direction: "up" } }]],
    ["invalid arrivals", [{ ...validStop, arrivals: {} }]],
    ["missing arrival", [{ ...validStop, arrivals: [null] }]],
    ["invalid route name", [{ ...validStop, arrivals: [{ ...validStop.arrivals[0], routeName: {} }] }]],
  ] as const)("keeps the transit error local without retrying %s", async (_, data) => {
    vi.mocked(fetchJson)
      .mockResolvedValueOnce({ ...transitPayload(5), data })
      .mockResolvedValueOnce(transitPayload(6));
    render(<QueryClientProvider client={client}><PublicTransitSection /></QueryClientProvider>);
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    const text = getDictionary("ko").pages.busInfo;
    expect(fetchJson).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert")).toHaveTextContent(text.infoUnavailableMessage);
    const retry = screen.getByRole("button", { name: text.retry });
    expect(retry).toHaveClass("ui-button-secondary");
    fireEvent.click(retry);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(screen.getByRole("button", { name: /^200 / })).toBeInTheDocument();
    expect(fetchJson).toHaveBeenCalledTimes(2);
  });

  it("keeps manual refresh focus and avoids duplicate requests during and after polling", async () => {
    let resolvePoll!: (payload: ReturnType<typeof transitPayload>) => void;
    vi.mocked(fetchJson)
      .mockResolvedValueOnce(transitPayload(10))
      .mockImplementationOnce(() => new Promise(resolve => { resolvePoll = resolve; }))
      .mockResolvedValue(transitPayload(3));
    render(<QueryClientProvider client={client}><PublicTransitSection /></QueryClientProvider>);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    const refresh = screen.getByRole("button", { name: getDictionary("ko").pages.busInfo.refreshTransit });
    expect(screen.getByText(/서울·경기 버스 정보/)).toHaveTextContent("10초마다 갱신");
    refresh.focus();

    await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
    expect(fetchJson).toHaveBeenCalledTimes(2);
    expect(refresh).toHaveFocus();
    expect(refresh).not.toBeDisabled();
    expect(refresh).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(refresh);
    expect(fetchJson).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolvePoll(transitPayload(7));
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(refresh).toHaveFocus();
    expect(refresh).toHaveAttribute("aria-disabled", "false");

    await act(async () => {
      fireEvent.click(refresh);
      fireEvent.click(refresh);
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(fetchJson).toHaveBeenCalledTimes(3);
    expect(screen.getByRole("button", { name: /^200 / })).toHaveTextContent("3분");
    expect(refresh).toHaveFocus();
  });

  it.each(["ko", "en"] as const)("keeps all four directions together for a back gate deep link (%s)", async locale => {
    window.history.replaceState(null, "", "?tab=public-transit&stop=humun-down");
    vi.mocked(fetchJson).mockResolvedValue(transitPayload(10));
    render(<QueryClientProvider client={client}>
      <LocaleProvider locale={locale}><PublicTransitSection /></LocaleProvider>
    </QueryClientProvider>);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });

    const labels = getDictionary(locale).pages.busInfo.stopLabels;
    const selected = screen.getByRole("button", { name: labels.humunDown, pressed: true });
    expect(selected.parentElement).toHaveClass("grid-cols-2");
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(3);
    expect(selected).not.toHaveFocus();
  });

  it("announces the selected stop and updates its state independently of bus details", async () => {
    vi.mocked(fetchJson).mockResolvedValue(transitPayload(10));
    const { rerender } = render(<QueryClientProvider client={client}><PublicTransitSection /></QueryClientProvider>);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    const selected = screen.getByRole("button", { pressed: true });
    const next = screen.getAllByRole("button", { pressed: false })[0];
    fireEvent.click(next);
    rerender(<QueryClientProvider client={client}><PublicTransitSection /></QueryClientProvider>);
    expect(window.location.search).toContain("stop=jungmun-down");
    expect(window.location.search).toContain("tab=public-transit");
    expect(selected).toHaveAttribute("aria-pressed", "false");
    expect(next).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("updates the open detail after polling without moving focus", async () => {
    vi.mocked(fetchJson)
      .mockResolvedValueOnce(transitPayload(10))
      .mockResolvedValue(transitPayload(7));
    await openBusDetail();
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("10분")).toBeInTheDocument();
    const closeButton = within(dialog).getByRole("button", { name: "닫기" });
    closeButton.focus();

    await act(async () => { await vi.advanceTimersByTimeAsync(10000); });

    expect(fetchJson).toHaveBeenCalledTimes(2);
    expect(within(dialog).getByText("7분")).toBeInTheDocument();
    expect(within(dialog).queryByText("10분")).not.toBeInTheDocument();
    expect(closeButton).toHaveFocus();
  });

  it("closes a removed route and does not reopen it when it returns", async () => {
    vi.mocked(fetchJson)
      .mockResolvedValueOnce(transitPayload(10))
      .mockResolvedValueOnce(transitPayload(null))
      .mockResolvedValue(transitPayload(5));
    await openBusDetail();
    await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
    expect(screen.getByRole("button", { name: /^200 / })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps available arrivals visible during a selected-stop partial failure", async () => {
    vi.mocked(fetchJson).mockResolvedValue({
      ...transitPayload(10),
      sourceStatus: "partial",
      stopStatuses: { "jungmun-up": { status: "partial" }, "jungmun-down": { status: "error" } },
    });
    const { rerender } = render(<QueryClientProvider client={client}><PublicTransitSection /></QueryClientProvider>);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    const text = getDictionary("ko").pages.busInfo;
    expect(screen.getByRole("button", { name: /^200 / })).toBeInTheDocument();
    expect(screen.getByText(text.transitPartialUnavailableMessage)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: text.stopLabels.jungmunDown }));
    rerender(<QueryClientProvider client={client}><PublicTransitSection /></QueryClientProvider>);
    expect(screen.getByText(text.transitStopUnavailable)).toBeInTheDocument();
    expect(screen.queryByText(text.noTransitInfo)).not.toBeInTheDocument();
  });

  it("does not attribute another stop's stale fallback to a successful empty stop", async () => {
    vi.mocked(fetchJson).mockResolvedValue({
      ...transitPayload(null),
      stale: true,
      sourceStatus: "stale",
      stopStatuses: { "jungmun-up": { status: "fresh" }, "jungmun-down": { status: "stale" } },
    });
    render(<QueryClientProvider client={client}><PublicTransitSection /></QueryClientProvider>);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    const dictionary = getDictionary("ko");
    expect(screen.getByText(dictionary.pages.busInfo.noTransitInfo)).toBeInTheDocument();
    expect(screen.queryByText(dictionary.liveData.statuses.stale)).not.toBeInTheDocument();
  });
});

it.each(["ko", "en"] as const)("shows a user-facing transit failure and retains retry in %s", async (locale) => {
  vi.mocked(fetchJson).mockRejectedValue(new Error("offline"));
  render(<LocaleProvider locale={locale}><QueryClientProvider client={client}>
    <PublicTransitSection />
  </QueryClientProvider></LocaleProvider>);
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  const text = getDictionary(locale).pages.busInfo;
  expect(screen.getByRole("alert")).toHaveTextContent(text.infoUnavailableMessage);
  expect(screen.getByRole("alert")).not.toHaveTextContent(/API.?키|API key|not configured/i);
  vi.mocked(fetchJson).mockResolvedValue(transitPayload(6));
  fireEvent.click(screen.getByRole("button", { name: text.retry }));
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^200 / })).toBeInTheDocument();
});
