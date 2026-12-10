import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, focusManager, onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import type { Locale } from "@/lib/i18n";
import { getRoommateText } from "@/lib/i18n/roommates";
import RoommateList from "./RoommateList";
import { ROOMMATE_REFRESH_INTERVAL_MS } from "./client";
import type { RoommatePostSummary } from "@/types/roommates";

const navigation = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({ usePathname: () => "/campus/roommates", useSearchParams: () => new URLSearchParams(navigation.search) }));

beforeEach(() => { navigation.search = ""; focusManager.setFocused(true); });
afterEach(() => { focusManager.setFocused(undefined); onlineManager.setOnline(true); vi.unstubAllGlobals(); });

const firstPagePost: RoommatePostSummary = {
  id: "first-post", nickname: "첫 페이지 작성자", dorm: "sion", roomSize: 2, roommatesNeeded: 1,
  stayStart: "2099-03-01", stayEnd: "2099-06-01", recruitUntil: "2099-03-01", habits: {},
  status: "recruiting", version: 1, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z",
};
const secondPagePost = { ...firstPagePost, id: "second-post", nickname: "다음 페이지 작성자" };
const nextCursor = "next-page-cursor";

function renderRoommateList(locale: Locale = "ko") {
  const client = new QueryClient();
  const tree = () => <QueryClientProvider client={client}><LocaleProvider locale={locale}><RoommateList /></LocaleProvider></QueryClientProvider>;
  const view = render(tree());
  return { rerender: () => view.rerender(tree()), unmount: view.unmount };
}

async function returnToBoard() {
  await act(async () => { focusManager.setFocused(false); focusManager.setFocused(true); });
}

describe("roommate listing background refresh", () => {
  it("does not reload on rapid tab returns and refreshes stale data without replacing the screen or filter input", async () => {
    const now = Date.now(); const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    let resolve!: (response: Response) => void;
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ items: [], nextCursor: null }))
      .mockImplementationOnce(() => new Promise<Response>((done) => { resolve = done; })); vi.stubGlobal("fetch", fetch);
    const client = new QueryClient();
    render(<QueryClientProvider client={client}><RoommateList /></QueryClientProvider>);
    expect(await screen.findByText("현재 조건에 맞는 모집글이 없습니다.")).toBeVisible();
    const dorm = screen.getByLabelText("기숙사"); fireEvent.change(dorm, { target: { value: "eden" } });
    for (let index = 0; index < 3; index += 1) await returnToBoard();
    expect(fetch).toHaveBeenCalledTimes(1); expect(dorm).toHaveValue("eden");
    clock.mockReturnValue(now + ROOMMATE_REFRESH_INTERVAL_MS); await returnToBoard();
    expect(fetch).toHaveBeenCalledTimes(2); expect(fetch.mock.calls[1][0]).toBe("/api/roommates/posts?");
    expect(screen.getByText("현재 조건에 맞는 모집글이 없습니다.")).toBeVisible();
    expect(screen.queryByLabelText("불러오는 중…")).not.toBeInTheDocument(); expect(screen.getByLabelText("기숙사")).toBe(dorm);
    await act(async () => resolve(Response.json({ items: [], nextCursor: null })));
    await waitFor(() => expect(client.isFetching()).toBe(0)); expect(dorm).toHaveValue("eden");
  });
  it("waits five minutes after a failed refresh before automatic retry and allows an immediate manual retry", async () => {
    const now = Date.now(); const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ items: [], nextCursor: null }))
      .mockResolvedValueOnce(Response.json({ code: "AUTH_UNAVAILABLE" }, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ code: "AUTH_UNAVAILABLE" }, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ items: [], nextCursor: null })); vi.stubGlobal("fetch", fetch);
    const client = new QueryClient();
    render(<QueryClientProvider client={client}><RoommateList /></QueryClientProvider>);
    expect(await screen.findByText("현재 조건에 맞는 모집글이 없습니다.")).toBeVisible();
    clock.mockReturnValue(now + ROOMMATE_REFRESH_INTERVAL_MS); await returnToBoard();
    expect(await screen.findByRole("alert")).toHaveTextContent("지금은 룸메이트 게시판을 이용할 수 없습니다.");
    for (let index = 0; index < 3; index += 1) await returnToBoard();
    clock.mockReturnValue(now + 2 * ROOMMATE_REFRESH_INTERVAL_MS - 1); await returnToBoard();
    expect(fetch).toHaveBeenCalledTimes(2);
    clock.mockReturnValue(now + 2 * ROOMMATE_REFRESH_INTERVAL_MS); await returnToBoard();
    await waitFor(() => expect(client.getQueryState(["roommates", "list", "", ""])?.errorUpdatedAt).toBe(now + 2 * ROOMMATE_REFRESH_INTERVAL_MS));
    expect(fetch).toHaveBeenCalledTimes(3); await returnToBoard(); expect(fetch).toHaveBeenCalledTimes(3);
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByText("현재 조건에 맞는 모집글이 없습니다.")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument(); expect(fetch).toHaveBeenCalledTimes(4);
  });

  it("uses the refreshed cursor when more is requested after a pending first-page refresh", async () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    const newCursor = "refreshed-cursor";
    const newFirst = { ...firstPagePost, id: "updated-first", nickname: "새로 갱신한 첫 글" };
    let resolveRefresh!: (response: Response) => void;
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ items: [firstPagePost], nextCursor }))
      .mockImplementationOnce(() => new Promise<Response>(resolve => { resolveRefresh = resolve; }))
      .mockResolvedValueOnce(Response.json({ items: [secondPagePost], nextCursor: null }));
    vi.stubGlobal("fetch", fetch);
    renderRoommateList();
    await screen.findByText(firstPagePost.nickname);

    clock.mockReturnValue(now + ROOMMATE_REFRESH_INTERVAL_MS);
    await returnToBoard();
    const more = screen.getByRole("button", { name: "더 보기" });
    await waitFor(() => expect(more).toBeDisabled());
    fireEvent.click(more);
    expect(fetch).toHaveBeenCalledTimes(2);
    await act(async () => resolveRefresh(Response.json({ items: [newFirst], nextCursor: newCursor })));
    expect(await screen.findByText(newFirst.nickname)).toBeVisible();
    expect(screen.queryByText(firstPagePost.nickname)).not.toBeInTheDocument();

    fireEvent.click(more);
    expect(await screen.findByText(secondPagePost.nickname)).toBeVisible();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "/api/roommates/posts?", "/api/roommates/posts?", `/api/roommates/posts?cursor=${newCursor}`,
    ]);
  });

  it("retains both loaded pages when a transient refresh fails on the second page", async () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    const newCursor = "refreshed-cursor";
    const newSecond = { ...secondPagePost, nickname: "새로 갱신한 둘째 글" };
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ items: [firstPagePost], nextCursor }))
      .mockResolvedValueOnce(Response.json({ items: [secondPagePost], nextCursor: "old-third-cursor" }))
      .mockResolvedValueOnce(Response.json({ items: [firstPagePost], nextCursor: newCursor }))
      .mockResolvedValueOnce(Response.json({ code: "REQUEST_FAILED" }, { status: 502 }))
      .mockResolvedValueOnce(Response.json({ items: [firstPagePost], nextCursor: newCursor }))
      .mockResolvedValueOnce(Response.json({ items: [newSecond], nextCursor: null }));
    vi.stubGlobal("fetch", fetch);
    renderRoommateList();
    await screen.findByText(firstPagePost.nickname);
    fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    await screen.findByText(secondPagePost.nickname);

    clock.mockReturnValue(now + ROOMMATE_REFRESH_INTERVAL_MS);
    await returnToBoard();
    await screen.findByRole("alert");
    expect(screen.getByText(firstPagePost.nickname)).toBeVisible();
    expect(screen.getByText(secondPagePost.nickname)).toBeVisible();
    expect(screen.getByRole("button", { name: "더 보기" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByText(newSecond.nickname)).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "/api/roommates/posts?", `/api/roommates/posts?cursor=${nextCursor}`,
      "/api/roommates/posts?", `/api/roommates/posts?cursor=${newCursor}`,
      "/api/roommates/posts?", `/api/roommates/posts?cursor=${newCursor}`,
    ]);
  });

  it.each([
    { status: 403, code: "FORBIDDEN", message: "forbidden" },
    { status: 503, code: "AUTH_UNAVAILABLE", message: "unavailable" },
  ] as const)("discards loaded pages after $code until a fresh list succeeds", async ({ status, code, message }) => {
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    const text = getRoommateText("ko");
    const refreshCursor = "refresh-cursor";
    const partiallyRefreshed = { ...firstPagePost, nickname: "갱신 중인 글" };
    const newlyAuthorized = { ...firstPagePost, id: "newly-authorized", nickname: "인증 후 새 글" };
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ items: [firstPagePost], nextCursor }))
      .mockResolvedValueOnce(Response.json({ items: [secondPagePost], nextCursor: null }))
      .mockResolvedValueOnce(Response.json({ items: [partiallyRefreshed], nextCursor: refreshCursor }))
      .mockResolvedValueOnce(Response.json({ code }, { status }))
      .mockRejectedValueOnce(new TypeError("Network unavailable"))
      .mockResolvedValueOnce(Response.json({ items: [newlyAuthorized], nextCursor: null }));
    vi.stubGlobal("fetch", fetch);
    renderRoommateList();
    await screen.findByText(firstPagePost.nickname);
    fireEvent.click(screen.getByRole("button", { name: text.more }));
    await screen.findByText(secondPagePost.nickname);

    clock.mockReturnValue(now + ROOMMATE_REFRESH_INTERVAL_MS);
    await returnToBoard();
    await screen.findByText(text[message]);
    expect(screen.queryByText(firstPagePost.nickname)).not.toBeInTheDocument();
    expect(screen.queryByText(secondPagePost.nickname)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: text.more })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: text.retry }));
    await screen.findByText(text.failed);
    expect(screen.queryByText(firstPagePost.nickname)).not.toBeInTheDocument();
    expect(screen.queryByText(secondPagePost.nickname)).not.toBeInTheDocument();
    expect(screen.queryByText(partiallyRefreshed.nickname)).not.toBeInTheDocument();
    expect(screen.queryByText(text.empty)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: text.retry }));
    expect(await screen.findByText(newlyAuthorized.nickname)).toBeVisible();
    expect(screen.queryByText(firstPagePost.nickname)).not.toBeInTheDocument();
    expect(screen.queryByText(secondPagePost.nickname)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "/api/roommates/posts?", `/api/roommates/posts?cursor=${nextCursor}`,
      "/api/roommates/posts?", `/api/roommates/posts?cursor=${refreshCursor}`,
      "/api/roommates/posts?", "/api/roommates/posts?",
    ]);
  });

  it("respects the first-page 429 deadline after a reconnect and a manual retry", async () => {
    vi.useFakeTimers();
    vi.setSystemTime("2026-12-06T00:00:00.000Z");
    const retryAt = "2026-12-06T00:01:00.000Z";
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ code: "RATE_LIMITED", retryAt }, { status: 429 }))
      .mockResolvedValueOnce(Response.json({ items: [firstPagePost], nextCursor: null }));
    vi.stubGlobal("fetch", fetch);
    const { unmount } = renderRoommateList();
    const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
    try {
      await advance(5);
      await act(async () => { onlineManager.setOnline(false); onlineManager.setOnline(true); });
      await advance(5);
      expect(fetch).toHaveBeenCalledTimes(1);
      const retry = screen.getByRole("button", { name: "다시 시도" });
      expect(retry).toBeDisabled();
      fireEvent.click(retry);
      await advance(Date.parse(retryAt) - Date.now());
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(retry).toBeEnabled();

      fireEvent.click(retry);
      await advance(5);
      expect(screen.getByText(firstPagePost.nickname)).toBeVisible();
      expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/roommates/posts?", "/api/roommates/posts?"]);
    } finally {
      unmount();
      vi.useRealTimers();
    }
  });
});

describe("roommate listing next-page failures", () => {
  it.each([502, 503, "network"])("keeps the first page after %s and retries only the failed cursor", async (failure) => {
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ items: [firstPagePost], nextCursor }));
    if (typeof failure === "number") fetch.mockResolvedValueOnce(Response.json({ code: "REQUEST_FAILED" }, { status: failure }));
    else fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    fetch.mockResolvedValueOnce(Response.json({ items: [secondPagePost], nextCursor: null }));
    vi.stubGlobal("fetch", fetch);
    renderRoommateList();

    const firstPost = await screen.findByText(firstPagePost.nickname);
    fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    await screen.findByRole("alert");
    expect(firstPost).toBeVisible();
    expect(screen.queryByText(secondPagePost.nickname)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByText(secondPagePost.nickname)).toBeVisible();
    expect(firstPost).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "/api/roommates/posts?", `/api/roommates/posts?cursor=${nextCursor}`, `/api/roommates/posts?cursor=${nextCursor}`,
    ]);
  });

  it.each(["ko", "en"] as const)("keeps earlier results and waits for the next-page retry time in %s", async (locale) => {
    vi.useFakeTimers();
    vi.setSystemTime("2026-12-06T00:00:00.000Z");
    const retryAt = "2026-12-06T00:01:17.250Z";
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ items: [firstPagePost], nextCursor }))
      .mockResolvedValueOnce(Response.json({ code: "RATE_LIMITED", retryAt }, { status: 429 }))
      .mockResolvedValueOnce(Response.json({ items: [secondPagePost], nextCursor: null }));
    vi.stubGlobal("fetch", fetch);
    const { unmount } = renderRoommateList(locale);
    const text = getRoommateText(locale);
    const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

    try {
      await advance(5);
      fireEvent.click(screen.getByRole("button", { name: text.more }));
      await advance(5);
      expect(screen.getByText(firstPagePost.nickname)).toBeVisible();
      const nextAllowed = new Intl.DateTimeFormat(locale, { timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "short" }).format(new Date(retryAt));
      expect(screen.getByRole("alert")).toHaveTextContent(`${text.limited} ${text.nextAllowed}: ${nextAllowed}`);
      const retry = screen.getByRole("button", { name: text.retry });
      expect(retry).toBeDisabled();
      fireEvent.click(retry);
      await advance(Date.parse(retryAt) - Date.now() - 1);
      expect(retry).toBeDisabled();
      expect(fetch).toHaveBeenCalledTimes(2);

      await advance(1);
      expect(retry).toBeEnabled();
      expect(fetch).toHaveBeenCalledTimes(2);
      fireEvent.click(retry);
      await advance(5);
      expect(screen.getByText(firstPagePost.nickname)).toBeVisible();
      expect(screen.getByText(secondPagePost.nickname)).toBeVisible();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(fetch.mock.calls.map(([url]) => url)).toEqual([
        "/api/roommates/posts?", `/api/roommates/posts?cursor=${nextCursor}`, `/api/roommates/posts?cursor=${nextCursor}`,
      ]);
    } finally {
      unmount();
      vi.useRealTimers();
    }
  });

  it.each([
    { status: 401, code: "UNAUTHENTICATED" },
    { status: 403, code: "FORBIDDEN" },
    { status: 503, code: "FEATURE_DISABLED" },
    { status: 503, code: "AUTH_UNAVAILABLE" },
  ])("hides prior records after $code on the next page", async ({ status, code }) => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ items: [firstPagePost], nextCursor }))
      .mockResolvedValueOnce(Response.json({ code }, { status }));
    vi.stubGlobal("fetch", fetch);
    renderRoommateList();

    await screen.findByText(firstPagePost.nickname);
    fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    await screen.findByRole("alert");
    expect(screen.queryByText(firstPagePost.nickname)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "더 보기" })).not.toBeInTheDocument();
  });

  it.each([401, 403])("keeps the list hidden on initial HTTP %i", async (status) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({
      items: [firstPagePost], nextCursor,
    }, { status })));
    renderRoommateList();

    await screen.findByRole("alert");
    expect(screen.queryByText(firstPagePost.nickname)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "더 보기" })).not.toBeInTheDocument();
  });

  it("does not carry recovered pages or their cursor to a different filter", async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ items: [firstPagePost], nextCursor }))
      .mockResolvedValueOnce(Response.json({ code: "REQUEST_FAILED" }, { status: 502 }))
      .mockImplementationOnce(() => new Promise<Response>(() => {}));
    vi.stubGlobal("fetch", fetch);
    const { rerender } = renderRoommateList();

    await screen.findByText(firstPagePost.nickname);
    fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    await screen.findByRole("alert");
    navigation.search = "dorm=eden";
    rerender();

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
    expect(fetch.mock.calls[2][0]).toBe("/api/roommates/posts?dorm=eden");
    expect(screen.queryByText(firstPagePost.nickname)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "다시 시도" })).not.toBeInTheDocument();
  });
});
