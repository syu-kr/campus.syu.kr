import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useQuery } from "@tanstack/react-query";
import { getDictionary } from "@/lib/i18n";
import { ROOM_SEAT_MAP_URLS } from "@/lib/library";
import LibraryPage from "./page";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getPublicContentAlias } from "@/lib/public-content-aliases";

vi.mock("@tanstack/react-query", () => ({ useQuery: vi.fn() }));

it("hides unused rooms from both lists and preserves the eighth room's seat-modal destination", () => {
  vi.mocked(useQuery).mockReturnValue({
    data: {
      success: true, source: "library-reading-room", sourceStatus: "fresh", stale: false,
      timestamp: "2026-10-26T00:00:00Z",
      data: ROOM_SEAT_MAP_URLS.map((_, index) => ({
        strRoomNm: index === 3 ? "채움실" : index === 7 ? "1층 집중실" : `열람실 ${index + 1}`,
        strTotalSeat: 100, strUseSeat: 10, strRemainSeat: 90,
      })),
    },
    isLoading: false, isFetching: false, isError: false, refetch: vi.fn(),
  } as unknown as ReturnType<typeof useQuery>);
  render(<LibraryPage />);
  const text = getDictionary("ko").pages.library;
  expect(screen.queryByText("채움실")).not.toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: text.viewSeats })).toHaveLength(4);
  expect(screen.queryByText("1층 집중실")).not.toBeInTheDocument();
  const expand = screen.getByRole("button", { name: text.showRooms.replace("{count}", "7") });
  fireEvent.click(expand);
  expect(expand).toHaveAttribute("aria-expanded", "true");
  expect(screen.getAllByRole("button", { name: text.viewSeats })).toHaveLength(7);
  fireEvent.click(screen.getByRole("button", { name: text.collapseRooms }));
  expect(expand).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText("1층 집중실")).not.toBeInTheDocument();
  fireEvent.click(expand);
  fireEvent.click(screen.getByRole("button", { name: text.semester }));
  expect(screen.queryByText("채움실")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: text.vacation }));
  expect(screen.queryByText("채움실")).not.toBeInTheDocument();
  const focusRoom = screen.getByText("1층 집중실").closest("div")!;
  fireEvent.click(within(focusRoom).getByRole("button", { name: text.viewSeats }));
  const dialog = screen.getByRole("dialog", { name: text.seatStatusTitle });
  expect(dialog.querySelector("iframe")).toHaveAttribute("src", ROOM_SEAT_MAP_URLS[7]);
  expect(within(dialog).getByRole("link", { name: text.openInNewTab })).toHaveAttribute("href", ROOM_SEAT_MAP_URLS[7]);
});

it("shows only English seat-room aliases and retains their original seat-map destinations", () => {
  const names = ["열람실", "제1자료실A", "제1자료실B", "채움실", "제2자료실A", "제2자료실B", "3층 집중실", "1층 집중실"];
  vi.mocked(useQuery).mockReturnValue({
    data: { success: true, source: "library-reading-room", sourceStatus: "fresh", stale: false, timestamp: "2026-10-26T00:00:00Z", data: names.map(strRoomNm => ({ strRoomNm, strTotalSeat: 100, strUseSeat: 10, strRemainSeat: 90 })) },
    isLoading: false, isFetching: false, isError: false, refetch: vi.fn(),
  } as unknown as ReturnType<typeof useQuery>);
  const text = getDictionary("en").pages.library;
  render(<LocaleProvider locale="en"><LibraryPage /></LocaleProvider>);
  const seats = screen.getByRole("heading", { name: text.readingRoomStatus }).closest(".rounded-card")!;
  expect(within(seats as HTMLElement).queryByText("1F Focus Room")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: text.showRooms.replace("{count}", "7") }));
  for (const name of names.filter(name => name !== "채움실")) {
    expect(within(seats as HTMLElement).getByText(getPublicContentAlias(name, "en"), { exact: true })).toBeInTheDocument();expect(within(seats as HTMLElement).queryByText(name, { exact: true })).not.toBeInTheDocument();
  }
  const finalRoom = within(seats as HTMLElement).getByText("1F Focus Room").closest("div")!;
  fireEvent.click(within(finalRoom).getByRole("button", { name: text.viewSeats }));
  expect(screen.getByRole("dialog", { name: text.seatStatusTitle }).querySelector("iframe")).toHaveAttribute("src", ROOM_SEAT_MAP_URLS[7]);
});

it("uses the library calendar for the KST semester boundary and does not read the shuttle calendar", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-14T23:59:00+09:00"));
  vi.mocked(useQuery).mockClear().mockReturnValue({
    isLoading: false, isFetching: false, isError: false, refetch: vi.fn(),
  } as unknown as ReturnType<typeof useQuery>);
  try {
    render(<LibraryPage />);
    const text = getDictionary("ko").pages.library;
    expect(screen.getByRole("button", { name: text.semester })).toHaveAttribute("aria-pressed", "true");
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(screen.getByRole("button", { name: text.vacation })).toHaveAttribute("aria-pressed", "true");
    expect(vi.mocked(useQuery).mock.calls.length).toBeGreaterThan(0);
    expect(vi.mocked(useQuery).mock.calls.every(([options]) => options.queryKey[0] === "library-reading-rooms")).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

describe("finals library hours notice", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(useQuery).mockReturnValue({
      isLoading: false, isFetching: false, isError: false, refetch: vi.fn(),
    } as unknown as ReturnType<typeof useQuery>);
  });

  afterEach(() => vi.useRealTimers());

  it.each(["ko", "en"] as const)("includes the %s notice in server HTML only during the published KST window", (locale) => {
    const title = getDictionary(locale).pages.library.finalsHours.title;
    const response = () => renderToString(<LocaleProvider locale={locale}><LibraryPage /></LocaleProvider>);
    vi.setSystemTime(new Date("2026-11-30T17:59:59+09:00"));
    expect(response()).not.toContain(title);
    vi.setSystemTime(new Date("2026-11-30T18:00:00+09:00"));
    expect(response()).toContain(title);
    vi.setSystemTime(new Date("2026-12-14T17:00:00+09:00"));
    expect(response()).not.toContain(title);
  });

  it("shows the notice at the published KST start and opens the Korean announcement on demand", () => {
    vi.setSystemTime(new Date("2026-11-30T17:59:59+09:00"));
    const dictionary = getDictionary("ko");
    const notice = dictionary.pages.library.finalsHours;
    render(<LibraryPage />);
    expect(screen.queryByRole("button", { name: notice.details })).not.toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(1_000); });
    const trigger = screen.getByRole("button", { name: notice.details });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: notice.title });
    expect(dialog).toHaveAccessibleDescription(notice.period);
    expect(within(dialog).getByText("1층 열람실과 3층 집중실을 개방합니다.")).toBeInTheDocument();
    expect(within(dialog).getByText("안식일에는 24시간 개방을 하지 않습니다.")).toBeInTheDocument();
    expect(within(dialog).getByText("지하 1층 나눔실은 개방하지 않습니다.")).toBeInTheDocument();
    expect(within(dialog).getByText("1층에 빈백을 한시적으로 비치합니다.")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: notice.source })).toHaveAttribute(
      "href", "https://www.instagram.com/p/DgUSUZyIxH9/?img_index=1",
    );
    const closeButton = within(dialog).getByRole("button", { name: dictionary.labels.closeModal });
    expect(closeButton).toHaveFocus();
    fireEvent.keyDown(closeButton, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    fireEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: notice.title })).toBeInTheDocument();
  });

  it("removes the English notice and its open dialog at the exact KST cutoff", () => {
    vi.setSystemTime(new Date("2026-12-14T16:59:59+09:00"));
    render(<LocaleProvider locale="en"><LibraryPage /></LocaleProvider>);
    const trigger = screen.getByRole("button", { name: "View details" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "24-Hour Library Access for Finals" });
    expect(dialog).toHaveAccessibleDescription("Nov 30 at 18:00 to Dec 14 at 17:00 (KST)");
    expect(within(dialog).getByText("The 1F Reading Room and 3F Focus Room are open.")).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(999); });
    expect(dialog).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1); });
    expect(dialog).not.toBeInTheDocument();
    expect(trigger).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Operating Hours" })).toHaveFocus();
  });
});

it("keeps one named reading-room region through loading, error, retry and successful refresh", () => {
  const text = getDictionary("ko").pages.library;
  const refetch = vi.fn();
  function setResponse(isFetching: boolean, isError: boolean, available = false) {
    vi.mocked(useQuery).mockReturnValue({
      isLoading: isFetching && !available, isFetching, isError, refetch,
      data: available ? { data: [{ strRoomNm: "1층 집중실", strUseSeat: 12, strTotalSeat: 40 }] } : undefined,
    } as unknown as ReturnType<typeof useQuery>);
  }
  setResponse(true, false);
  const { rerender } = render(<LibraryPage />);
  const region = screen.getByRole("region", { name: text.readingRoomStatus });
  expect(region).toHaveAttribute("aria-busy", "true");
  setResponse(false, true);
  rerender(<LibraryPage />);
  expect(region).toHaveAttribute("aria-busy", "false");
  expect(within(region).getByText(text.loadError)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: text.refresh }));
  expect(refetch).toHaveBeenCalledTimes(1);
  setResponse(false, false, true);
  rerender(<LibraryPage />);
  expect(within(region).getByText("1층 집중실")).toBeInTheDocument();
  expect(region).not.toHaveAttribute("tabindex");
  expect(within(region).getByRole("button", { name: text.viewSeats })).toBeEnabled();
  expect(screen.queryByRole("button", { name: text.showRooms.replace("{count}", "1") })).not.toBeInTheDocument();
});
