import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getDictionary } from "@/lib/i18n";
import LibraryPage from "./page";

const room = { strRoomNm: "1층 집중실", strUseSeat: 0, strTotalSeat: 0, strRemainSeat: 0 };
const text = getDictionary("ko").pages.library;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each([
  ["absent list", undefined],
  ["non-array", {}],
  ["missing room name", [{}]],
  ["invalid row before a valid room", [null, room]],
  ["invalid seat count", [{ ...room, strUseSeat: {} }]],
] as const)("keeps hours visible and allows manual recovery for %s", async (_, data) => {
  vi.useFakeTimers();
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ success: true, data }))
    .mockResolvedValueOnce(Response.json({ success: true, data: [room] }));
  vi.stubGlobal("fetch", fetch);
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><LibraryPage /></QueryClientProvider>);
  await act(async () => { await vi.advanceTimersByTimeAsync(500); });

  const region = within(screen.getByRole("region", { name: text.readingRoomStatus }));
  expect(screen.getByRole("heading", { name: text.operatingHours })).toBeVisible();
  expect(region.getByRole("alert")).toHaveTextContent(text.loadError);
  expect(fetch).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole("button", { name: text.refresh }));
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  expect(region.queryByRole("alert")).not.toBeInTheDocument();
  expect(region.getByText(room.strRoomNm)).toBeVisible();
  expect(region.getByText(text.seatsCheckNeeded)).toBeVisible();
  expect(fetch).toHaveBeenCalledTimes(2);
  client.clear();
});
