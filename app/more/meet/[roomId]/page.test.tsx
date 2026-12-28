import { Suspense } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { MeetRoomResponse } from "@/types/meet";
import { getMeetOwnerTokenKey } from "@/lib/meet";
import MeetRoomPage from "./page";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getDictionary } from "@/lib/i18n";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const slot = "2026-10-05T09:00:00+09:00";
const room: MeetRoomResponse = {
  room: {
    id: "test-room", title: "모임", description: "", dateStart: "2026-10-05",
    dateEnd: "2026-10-05", timeStart: "09:00", timeEnd: "10:00", slotMinutes: 60,
    participantCount: 0, responseClosesAt: null, acceptingResponses: true, expiresAt: null,
  },
  slots: [slot], participants: [],
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe.each(["ko", "en"] as const)("Meet response window (%s)", (locale) => {
  it("fits four days in a narrow desktop card and indicates only the remaining scroll directions", async () => {
    const slots = [5, 6, 7, 8].map(day => slot.replace("10-05", "10-0" + day));
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({
      ...room, room: { ...room.room, dateEnd: "2026-10-08" }, slots,
    })));
    await act(async () => {
      render(<LocaleProvider locale={locale}><Suspense fallback={null}>
        <MeetRoomPage params={Promise.resolve({ roomId: room.room.id })} />
      </Suspense></LocaleProvider>);
    });
    const viewport = document.querySelector<HTMLElement>(".m3-meet-dates")!;
    expect(viewport.firstElementChild).toHaveStyle({ minWidth: "456px" });
    expect(viewport.querySelectorAll("[data-slot]")).toHaveLength(4);
    expect(viewport).not.toHaveAttribute("data-more-right");
    Object.defineProperties(viewport, { clientWidth: { value: 400 }, scrollWidth: { value: 456 } });
    fireEvent.scroll(viewport);
    expect(viewport).toHaveAttribute("data-more-right");
    viewport.scrollLeft = 56;
    fireEvent.scroll(viewport);
    expect(viewport).toHaveAttribute("data-more-left");
    expect(viewport).not.toHaveAttribute("data-more-right");
  });

  it.each([
    { open: true, count: 0 },
    { open: false, count: 0 },
    { open: false, count: 1 },
  ])("matches guidance to open=$open and participants=$count", async ({ open, count }) => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({
      ...room,
      room: { ...room.room, acceptingResponses: open, participantCount: count },
      participants: count ? [{ nickname: "Test", availability: [slot], updatedAt: null }] : [],
    })));
    const text = getDictionary(locale).pages.meetRoom;
    await act(async () => {
      render(<LocaleProvider locale={locale}><Suspense fallback={null}>
        <MeetRoomPage params={Promise.resolve({ roomId: "test-room" })} />
      </Suspense></LocaleProvider>);
    });
    await screen.findByRole("heading", { name: room.room.title });
    expect(screen.queryAllByText(text.inviteEmpty)).toHaveLength(open ? 1 : 0);
    expect(screen.queryAllByText(text.closedWithoutResponses)).toHaveLength(!open && !count ? 1 : 0);
    expect(screen.queryAllByText(text.responseClosed)).toHaveLength(!open && count ? 1 : 0);
    expect(screen.queryAllByText(text.selectHelp)).toHaveLength(open ? 1 : 0);
    expect(screen.getByRole("heading", { name: open ? text.selectTitle : text.resultTitle })).toBeVisible();
    const summaries = open || count > 0 ? 1 : 0;
    expect(screen.queryAllByRole("heading", { name: text.bestSlotsTitle })).toHaveLength(summaries);
    expect(screen.queryAllByRole("heading", { name: new RegExp("^" + text.participantsPrefix) })).toHaveLength(summaries);
    if (count) {
      const participant = screen.getByText("Test", { selector: "dt" });
      expect(participant.nextElementSibling).toHaveTextContent(locale === "en" ? "1 slot" : "1칸");
      expect(screen.getByText(`1${text.countSeparator}${text.availableCountSuffix}`, { selector: "dd" })).toBeVisible();
    }
    if (!open) {
      expect(screen.queryByText(text.saveAction)).not.toBeInTheDocument();
      expect(document.querySelector("button[data-slot]")).toBeDisabled();
    }
  });
});

it("requires site confirmation before deleting with the original owner token", async () => {
  localStorage.setItem(getMeetOwnerTokenKey("test-room"), "owner-test-token");
  const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => Response.json(init?.method === "DELETE" ? { success: true } : room));
  vi.stubGlobal("fetch", fetchMock);
  await act(async () => { render(<Suspense fallback={null}><MeetRoomPage params={Promise.resolve({ roomId: "test-room" })} /></Suspense>); });
  const trigger = await screen.findByRole("button", { name: "이 방 삭제" });
  expect(trigger).toHaveClass("ui-button-ghost", "ui-delete-trigger");
  fireEvent.click(trigger);
  let dialog = screen.getByRole("dialog", { name: "이 방 삭제" });
  expect(within(dialog).getByRole("button", { name: "이 방 삭제" })).toHaveClass("ui-button-danger");
  expect(fetchMock.mock.calls.filter(([, init]) => init?.method === "DELETE")).toHaveLength(0);
  fireEvent.click(within(dialog).getByRole("button", { name: "취소" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(localStorage.getItem(getMeetOwnerTokenKey("test-room"))).toBe("owner-test-token");
  fireEvent.click(trigger);
  dialog = screen.getByRole("dialog", { name: "이 방 삭제" });
  fireEvent.click(within(dialog).getByRole("button", { name: "이 방 삭제" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/meet/rooms/test-room", {
    method: "DELETE", headers: { "x-owner-token": "owner-test-token" },
  }));
  await waitFor(() => expect(localStorage.getItem(getMeetOwnerTokenKey("test-room"))).toBeNull());
});

describe("Meet response editing when browser storage fails", () => {
  it.each(["read", "write"])("keeps a successful response editable after a storage %s failure", async (failure) => {
    vi.spyOn(Storage.prototype, failure === "read" ? "getItem" : "setItem")
      .mockImplementation(() => { throw new DOMException("Storage unavailable"); });
    let saved = false;
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "PUT") {
        saved = true;
        return Response.json({ editToken: "session-edit-token" });
      }
      return Response.json(saved
        ? { ...room, participants: [{ nickname: "학생", availability: [slot], updatedAt: null }] }
        : room);
    });
    vi.stubGlobal("fetch", fetchMock);
    const params = Promise.resolve({ roomId: "test-room" });
    await act(async () => {
      render(<Suspense fallback={null}><MeetRoomPage params={params} /></Suspense>);
    });
    fireEvent.change(await screen.findByLabelText("닉네임"), { target: { value: "학생" } });
    const slotButton = document.querySelector<HTMLButtonElement>(`button[data-slot="${slot}"]`)!;
    fireEvent.click(slotButton, { detail: 0 });
    fireEvent.click(screen.getByRole("button", { name: "내 가능 시간 저장" }));
    await screen.findByText("가능한 시간이 저장되었습니다.");
    expect(screen.getByText(/현재 화면을 유지해주세요/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("닉네임"), { target: { value: "다른 이름" } });
    fireEvent.change(screen.getByLabelText("닉네임"), { target: { value: "학생" } });
    fireEvent.click(screen.getByRole("button", { name: "기존 응답 덮어쓰기" }));
    fireEvent.click(screen.getByRole("button", { name: /^덮어쓰기$/ }));
    await waitFor(() => expect(fetchMock.mock.calls.filter(([, init]) => init?.method === "PUT")).toHaveLength(2));
    const writes = fetchMock.mock.calls.filter(([, init]) => init?.method === "PUT");
    expect(JSON.parse(String(writes[1][1]?.body)).editToken).toBe("session-edit-token");
  });
});

const secondSlot = "2026-10-05T10:00:00+09:00";

describe.each(["ko", "en"] as const)("Meet room recovery (%s)", (locale) => {
  it.each(["network", "unknown", "malformed"])("uses a loading error for %s and retries without a new room", async (failure) => {
    const fetchMock = vi.fn().mockImplementationOnce(async () => {
      if (failure === "network") throw new TypeError("Failed to fetch private backend");
      return Response.json({ error: "internal diagnostic" }, { status: failure === "unknown" ? 500 : 200 });
    }).mockResolvedValue(Response.json(room));
    vi.stubGlobal("fetch", fetchMock);
    const dictionary = getDictionary(locale);
    await act(async () => { render(<LocaleProvider locale={locale}><Suspense fallback={null}>
      <MeetRoomPage params={Promise.resolve({ roomId: "test-room" })} />
    </Suspense></LocaleProvider>); });
    const alert = await screen.findByRole("alert");
    expect(screen.getByRole("heading", { level: 1, name: dictionary.pages.meet.title })).toBeInTheDocument();
    expect(alert).toHaveTextContent(dictionary.pages.meetRoom.loadFailed);
    expect(alert).not.toHaveTextContent(dictionary.pages.meetRoom.errors.saveFailed);
    const link = screen.getByRole("link", { name: dictionary.pages.meetRoom.createRoom });
    expect(link).toHaveClass("ui-button-ghost");
    expect(link).toHaveAttribute("href", locale === "ko" ? "/more/meet" : "/en/more/meet");
    fireEvent.click(screen.getByRole("button", { name: dictionary.home.dashboard.retry }));
    expect(await screen.findByRole("heading", { name: "모임" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps nickname and selected time after a save network failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: unknown, init?: RequestInit) => {
      if (init?.method === "PUT") throw new TypeError("Failed to fetch private backend");
      return Response.json(room);
    }));
    const text = getDictionary(locale).pages.meetRoom;
    await act(async () => { render(<LocaleProvider locale={locale}><Suspense fallback={null}>
      <MeetRoomPage params={Promise.resolve({ roomId: "test-room" })} />
    </Suspense></LocaleProvider>); });
    fireEvent.change(await screen.findByLabelText(text.nickname), { target: { value: "학생" } });
    const slotButton = document.querySelector<HTMLButtonElement>(`button[data-slot="${slot}"]`)!;
    fireEvent.click(slotButton, { detail: 0 });
    fireEvent.click(screen.getByRole("button", { name: text.saveAction }));
    expect(await screen.findByRole("alert")).toHaveTextContent(text.errors.saveFailed);
    expect(screen.getByLabelText(text.nickname)).toHaveValue("학생");
    expect(slotButton).toHaveAttribute("aria-pressed", "true");
  });
});
const thirdSlot = "2026-10-05T11:00:00+09:00";

async function renderSelectableRoom(locale: "ko" | "en" = "ko") {
  const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) =>
    Response.json(init?.method === "PUT"
      ? { editToken: "test-edit-token" }
      : { ...room, room: { ...room.room, timeEnd: "12:00" }, slots: [slot, secondSlot, thirdSlot] }),
  );
  vi.stubGlobal("fetch", fetchMock);
  await act(async () => {
    render(
      <LocaleProvider locale={locale}><Suspense fallback={null}>
        <MeetRoomPage params={Promise.resolve({ roomId: "test-room" })} />
      </Suspense></LocaleProvider>,
    );
  });
  await screen.findByLabelText(getDictionary(locale).pages.meetRoom.nickname);
  const slotButtons = (value: string) =>
    document.querySelectorAll<HTMLButtonElement>(`button[data-slot="${value}"]`);
  return { fetchMock, slotButtons };
}

function pointerEvent(type: string, pointerType: "touch" | "mouse") {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  return event;
}

describe("Meet availability selection", () => {
  it("shows the selected slot count in each mobile date option, including singular and plural", async () => {
    const { slotButtons } = await renderSelectableRoom("en");
    const option = screen.getByRole("option", { name: /0 slots$/ });
    fireEvent.click(slotButtons(slot)[1], { detail: 0 });
    expect(option).toHaveTextContent(/1 slot$/);
    const total = screen.getByText("Selected available times:");
    expect(total).toBeVisible();
    expect(total).not.toHaveClass("border");
    expect(total.querySelector("strong")).toHaveTextContent("1 slot");
    fireEvent.click(slotButtons(secondSlot)[1], { detail: 0 });
    expect(option).toHaveTextContent(/2 slots$/);
    expect(total).toHaveTextContent("Selected available times: 2 slots");
    expect(screen.queryByText(/2 slots$/, { selector: "span" })).not.toBeInTheDocument();
  });

  it("allows touch panning without selecting and saves a subsequent tap once", async () => {
    const { fetchMock, slotButtons } = await renderSelectableRoom();
    const button = slotButtons(slot)[1];
    const nextButton = slotButtons(secondSlot)[1];
    const grid = button.parentElement!;
    expect(grid).toHaveClass("touch-pan-y");
    expect(grid).not.toHaveClass("touch-none");

    const down = pointerEvent("pointerdown", "touch");
    fireEvent(button, down);
    fireEvent(nextButton, pointerEvent("pointerover", "touch"));
    fireEvent(grid, pointerEvent("pointermove", "touch"));
    fireEvent(button, pointerEvent("pointercancel", "touch"));
    expect(down.defaultPrevented).toBe(false);
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(nextButton).toHaveAttribute("aria-pressed", "false");

    fireEvent(button, pointerEvent("pointerdown", "touch"));
    fireEvent(button, pointerEvent("pointerup", "touch"));
    fireEvent.click(button, { detail: 1 });
    expect(button).toHaveAttribute("aria-pressed", "true");
    fireEvent.change(screen.getByLabelText("닉네임"), { target: { value: "터치 학생" } });
    fireEvent.click(screen.getByRole("button", { name: "내 가능 시간 저장" }));
    await screen.findByText("가능한 시간이 저장되었습니다.");
    const writes = fetchMock.mock.calls.filter(([, init]) => init?.method === "PUT");
    expect(writes).toHaveLength(1);
    expect(JSON.parse(String(writes[0][1]?.body))).toMatchObject({
      nickname: "터치 학생", availability: [slot],
    });
  });

  it("keeps mouse drag selection, ignores its click, and ends on release or cancel", async () => {
    const { slotButtons } = await renderSelectableRoom();
    const button = slotButtons(slot)[0];
    const nextButton = slotButtons(secondSlot)[0];
    const lastButton = slotButtons(thirdSlot)[0];

    fireEvent(button, pointerEvent("pointerdown", "mouse"));
    fireEvent(nextButton, pointerEvent("pointerover", "mouse"));
    fireEvent(window, pointerEvent("pointerup", "mouse"));
    fireEvent.click(button, { detail: 1 });
    fireEvent(lastButton, pointerEvent("pointerover", "mouse"));
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(nextButton).toHaveAttribute("aria-pressed", "true");
    expect(lastButton).toHaveAttribute("aria-pressed", "false");

    fireEvent(button, pointerEvent("pointerdown", "mouse"));
    fireEvent(window, pointerEvent("pointercancel", "mouse"));
    fireEvent(nextButton, pointerEvent("pointerover", "mouse"));
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(nextButton).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps keyboard click selection and deselection", async () => {
    const { slotButtons } = await renderSelectableRoom();
    const button = slotButtons(slot)[0];
    fireEvent.click(button, { detail: 0 });
    expect(button).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(button, { detail: 0 });
    expect(button).toHaveAttribute("aria-pressed", "false");
  });
});
