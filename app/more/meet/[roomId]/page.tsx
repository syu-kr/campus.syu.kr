"use client";

import {
  FormEvent,
  PointerEvent,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { countLabel } from "@/lib/i18n/academic-count";

import { Card } from "@/app/components/Card";
import { Container } from "@/app/components/Container";
import "@/app/components/page-motion.css";
import {
  useDictionary,
  useLocale,
} from "@/app/components/LocaleProvider";
import { Modal } from "@/app/components/Modal";
import { Button, buttonStyles } from "@/app/components/Button";
import {
  formatDateLabel,
  formatDateTimeLabel,
  TimeRow,
} from "@/app/features/meet/availability-grid";
import {
  getMeetDatesFromSlots,
  getMeetOwnerTokenKey,
  getMeetTimesFromSlots,
} from "@/lib/meet";
import { localizePath, type Dictionary, type Locale } from "@/lib/i18n";
import type { MeetParticipant, MeetRoomResponse } from "@/types/meet";

interface PageProps {
  params: Promise<{
    roomId: string;
  }>;
}

type MeetRoomDictionary = Dictionary["pages"]["meetRoom"];
type MeetRoomErrors = MeetRoomDictionary["errors"];

const timeColumnWidth = 72;
const minDateWidth = 96;

function showDateOverflow(viewport: HTMLDivElement | null) {
  if (!viewport) return;
  const update = () => {
    viewport.toggleAttribute("data-more-left", viewport.scrollLeft > 1);
    viewport.toggleAttribute("data-more-right", viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1);
  };
  update();
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
  observer?.observe(viewport);
  if (viewport.firstElementChild) observer?.observe(viewport.firstElementChild);
  viewport.addEventListener("scroll", update);
  return () => {
    viewport.removeEventListener("scroll", update);
    observer?.disconnect();
  };
}

const meetRoomErrorKeys: Record<string, keyof MeetRoomErrors> = {
  "일정 방 코드 형식이 올바르지 않습니다": "invalidRoomCode",
  "일정 방을 찾을 수 없습니다": "roomNotFound",
  "일정 방 정보를 불러오지 못했습니다": "roomLoadFailed",
  "참여 정보를 저장하지 못했습니다": "saveFailed",
  "이 일정 방은 응답 시간이 마감되어 결과만 볼 수 있습니다": "roomClosed",
  "닉네임은 1자 이상 30자 이하로 입력해주세요": "nicknameInvalid",
  "이 닉네임의 기존 응답을 수정할 권한이 없습니다. 다른 닉네임을 사용해주세요.":
    "editForbidden",
  "이 일정 방의 최대 참여자 수에 도달했습니다": "maxParticipants",
  "Content-Type은 application/json이어야 합니다.": "contentType",
  "요청 본문이 너무 큽니다.": "requestTooLarge",
  "JSON 요청 본문이 올바르지 않습니다.": "invalidJson",
  "허용되지 않은 출처의 요청입니다.": "forbiddenOrigin",
  "요청 제한 설정이 완료되지 않았습니다.": "rateLimitConfig",
};

const meetRoomErrorCodeKeys: Record<string, keyof MeetRoomErrors> = {
  INVALID_ROOM_CODE: "invalidRoomCode",
  ROOM_NOT_FOUND: "roomNotFound",
  ROOM_LOAD_FAILED: "roomLoadFailed",
  SAVE_FAILED: "saveFailed",
  ROOM_CLOSED: "roomClosed",
  INVALID_NICKNAME: "nicknameInvalid",
  EDIT_FORBIDDEN: "editForbidden",
  MAX_PARTICIPANTS: "maxParticipants",
  UNSUPPORTED_CONTENT_TYPE: "contentType",
  REQUEST_TOO_LARGE: "requestTooLarge",
  INVALID_JSON: "invalidJson",
  FORBIDDEN_ORIGIN: "forbiddenOrigin",
  RATE_LIMIT_CONFIG_MISSING: "rateLimitConfig",
};

export default function MeetRoomPage({ params }: PageProps) {
  const router = useRouter();
  const { roomId } = use(params);
  const dictionary = useDictionary();
  const locale = useLocale();
  const text = dictionary.pages.meetRoom;
  const [data, setData] = useState<MeetRoomResponse | null>(null);
  const [nickname, setNickname] = useState("");
  const [availability, setAvailability] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [dragMode, setDragMode] = useState<boolean | null>(null);
  const [mobileDate, setMobileDate] = useState("");
  const [overwriteConfirmOpen, setOverwriteConfirmOpen] = useState(false);
  const [participantEditToken, setParticipantEditToken] = useState("");
  const participantTokens = useRef(new Map<string, string>());
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [ownerToken, setOwnerToken] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const loadRoom = useCallback(async () => {
    setError("");
    setIsLoading(true);

    try {
      const response = await fetch(`/api/meet/rooms/${roomId}`, {
        cache: "no-store",
      });
      const roomData = await response.json();

      if (!response.ok) {
        setError(getMeetRoomErrorMessage(roomData, text, text.loadFailed));
        return;
      }

      if (!roomData?.room || !Array.isArray(roomData.slots) || !Array.isArray(roomData.participants)) {
        throw new Error("Invalid room response");
      }
      setData(roomData);
    } catch {
      setError(text.loadFailed);
    } finally {
      setIsLoading(false);
    }
  }, [roomId, text]);

  useEffect(() => {
    void loadRoom();
  }, [loadRoom]);

  useEffect(() => {
    try {
      setOwnerToken(localStorage.getItem(getMeetOwnerTokenKey(roomId)) || "");
    } catch {
      setOwnerToken("");
    }
  }, [roomId]);

  useEffect(() => {
    if (!mobileDate && data?.slots.length) {
      setMobileDate(data.slots[0].slice(0, 10));
    }
  }, [data, mobileDate]);

  useEffect(() => {
    if (dragMode === null) return;

    const stopDrag = () => setDragMode(null);
    window.addEventListener("pointerup", stopDrag);
    window.addEventListener("pointercancel", stopDrag);

    return () => {
      window.removeEventListener("pointerup", stopDrag);
      window.removeEventListener("pointercancel", stopDrag);
    };
  }, [dragMode]);

  useEffect(() => {
    const normalizedNickname = nickname.trim().toLocaleLowerCase("ko-KR");
    if (!normalizedNickname) {
      setParticipantEditToken("");
      return;
    }

    const key = getParticipantTokenKey(roomId, normalizedNickname);
    const sessionToken = participantTokens.current.get(key);
    if (sessionToken) {
      setParticipantEditToken(sessionToken);
      return;
    }
    try {
      const storedToken = localStorage.getItem(key) || "";
      setParticipantEditToken(storedToken);
      if (storedToken) participantTokens.current.set(key, storedToken);
    } catch {
      setParticipantEditToken("");
      setStorageUnavailable(true);
    }
  }, [nickname, roomId]);

  const dates = useMemo(
    () => (data ? getMeetDatesFromSlots(data.slots) : []),
    [data],
  );
  const times = useMemo(
    () => (data ? getMeetTimesFromSlots(data.slots) : []),
    [data],
  );
  const slotSet = useMemo(() => new Set(data?.slots || []), [data]);
  const matchedParticipant = useMemo(() => {
    const normalized = nickname.trim();
    if (!normalized || !data) return null;

    return (
      data.participants.find(
        (participant) => participant.nickname === normalized,
      ) || null
    );
  }, [data, nickname]);
  const isClosed = !data?.room.acceptingResponses;
  const selectedCountByDate = useMemo(() => {
    const counts = new Map<string, number>();
    availability.forEach((slot) => {
      const date = slot.slice(0, 10);
      counts.set(date, (counts.get(date) || 0) + 1);
    });
    return counts;
  }, [availability]);

  const bestSlots = useMemo(() => {
    if (!data) return [];

    const counts = new Map<string, number>();
    for (const slot of data.slots) {
      counts.set(slot, 0);
    }

    for (const participant of data.participants) {
      for (const slot of participant.availability) {
        counts.set(slot, (counts.get(slot) || 0) + 1);
      }
    }

    const maxCount = Math.max(0, ...Array.from(counts.values()));
    if (maxCount === 0) return [];

    return Array.from(counts.entries())
      .filter(([, count]) => count === maxCount)
      .slice(0, 6)
      .map(([slot, count]) => ({ slot, count }));
  }, [data]);

  const deleteRoom = async () => {
    if (!ownerToken || isDeleting) return;

    setIsDeleting(true);
    setError("");
    try {
      const response = await fetch(`/api/meet/rooms/${roomId}`, {
        method: "DELETE",
        headers: { "x-owner-token": ownerToken },
      });
      if (!response.ok) throw new Error(text.deleteFailed);

      try {
        localStorage.removeItem(getMeetOwnerTokenKey(roomId));
      } catch {
        // The server-side deletion already succeeded.
      }
      router.replace(localizePath("/more/meet", locale));
    } catch {
      setError(text.deleteFailed);
    } finally {
      setIsDeleting(false);
      setDeleteConfirmOpen(false);
    }
  };

  const participantBySlot = useMemo(() => {
    const result = new Map<string, MeetParticipant[]>();
    if (!data) return result;

    for (const participant of data.participants) {
      for (const slot of participant.availability) {
        const participants = result.get(slot) || [];
        participants.push(participant);
        result.set(slot, participants);
      }
    }

    return result;
  }, [data]);

  const handleSlotPointerDown = (
    event: PointerEvent<HTMLButtonElement>,
    slot: string,
  ) => {
    if (event.pointerType === "touch") return;
    event.preventDefault();
    const nextMode = !availability.has(slot);
    setDragMode(nextMode);
    setSlotValue(slot, nextMode);
  };

  const handleSlotPointerEnter = (slot: string) => {
    if (dragMode === null) return;
    setSlotValue(slot, dragMode);
  };

  const handleSlotToggle = (slot: string) => {
    setSlotValue(slot, !availability.has(slot));
  };

  const handlePointerEnd = () => {
    setDragMode(null);
  };

  const handleGridPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch" || dragMode === null) return;

    const target = document.elementFromPoint(event.clientX, event.clientY);
    const slot = target
      ?.closest<HTMLButtonElement>("button[data-slot]")
      ?.getAttribute("data-slot");

    if (slot) {
      setSlotValue(slot, dragMode);
    }
  };

  const setSlotValue = (slot: string, selected: boolean) => {
    if (!slotSet.has(slot)) return;

    setAvailability((current) => {
      const next = new Set(current);
      if (selected) {
        next.add(slot);
      } else {
        next.delete(slot);
      }
      return next;
    });
  };

  const handleLoadParticipant = () => {
    if (!matchedParticipant) return;
    setAvailability(new Set(matchedParticipant.availability));
    setStatus(text.loadedStatus);
  };

  const saveAvailability = async () => {
    setError("");
    setStatus("");

    if (isClosed) {
      setError(text.responseClosed);
      return;
    }

    if (availability.size === 0) {
      setError(text.selectOneError);
      return;
    }

    setIsSaving(true);

    try {
      const response = await fetch(
        `/api/meet/rooms/${roomId}/participants`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            nickname,
            availability: Array.from(availability),
            editToken: participantEditToken || undefined,
          }),
        },
      );
      const result = await response.json();

      if (!response.ok) {
        setError(getMeetRoomErrorMessage(result, text, text.errors.saveFailed));
        return;
      }

      if (typeof result.editToken === "string") {
        const normalizedNickname = nickname.trim().toLocaleLowerCase("ko-KR");
        const key = getParticipantTokenKey(roomId, normalizedNickname);
        participantTokens.current.set(key, result.editToken);
        setParticipantEditToken(result.editToken);
        try {
          localStorage.setItem(key, result.editToken);
        } catch {
          setStorageUnavailable(true);
        }
      }

      setStatus(text.savedStatus);
      await loadRoom();
    } catch {
      setError(text.errors.saveFailed);
    } finally {
      setIsSaving(false);
      setOverwriteConfirmOpen(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (matchedParticipant) {
      setOverwriteConfirmOpen(true);
      return;
    }

    await saveAvailability();
  };

  if (isLoading) {
    return (
      <Container className="py-6 sm:py-8">
        <h1 className="mb-6">{dictionary.pages.meet.title}</h1>
        <Card hover={false}>
          <p className="text-sm text-neutral-600">{text.loading}</p>
        </Card>
      </Container>
    );
  }

  if (!data) {
    return (
      <Container className="py-6 sm:py-8">
        <h1 className="mb-6">{dictionary.pages.meet.title}</h1>
        <Card className="border border-red-200 bg-red-50" hover={false}>
          <p className="text-sm text-red-700" role="alert">{error || text.notFound}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => void loadRoom()}>
              {dictionary.home.dashboard.retry}
            </Button>
            <Link href={localizePath("/more/meet", locale)} className={buttonStyles("ghost")}>
              {text.createRoom}
            </Link>
          </div>
        </Card>
      </Container>
    );
  }

  const closedWithoutResponses = isClosed && data.participants.length === 0;

  return (
    <Container className="py-6 sm:py-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 mb-2">
          {data.room.title}
        </h1>
        {data.room.description && (
          <p className="text-neutral-600">{data.room.description}</p>
        )}
        <div
          className={`mt-4 rounded-lg border px-3 py-2 text-sm ${
            data.room.acceptingResponses
              ? "border-green-200 bg-green-50 text-green-800"
              : "border-neutral-200 bg-neutral-100 text-neutral-700"
          }`}
        >
          {data.room.acceptingResponses
            ? `${text.responseOpenPrefix} ${formatDateTimeLabel(
                data.room.responseClosesAt,
                locale,
                text.missingDeadline,
              )}${text.responseOpenSuffix}`
            : closedWithoutResponses
              ? text.closedWithoutResponses
              : text.responseClosed}
        </div>
        <p className="mt-2 text-xs text-neutral-500">
          {text.invitePrivacyNotice}
        </p>
        {ownerToken && (
          <Button
            variant="ghost"
            onClick={() => setDeleteConfirmOpen(true)}
            disabled={isDeleting}
            className="ui-delete-trigger mt-3"
          >
            {isDeleting ? text.deletingRoom : text.deleteRoom}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6">
        <form onSubmit={handleSubmit} className="min-w-0 space-y-4">
          {!isClosed && (
            <Card hover={false}>
              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-3 sm:items-end">
                <div>
                  <label
                    htmlFor="nickname"
                    className="block text-sm font-semibold text-neutral-900 mb-2"
                  >
                    {text.nickname}
                  </label>
                  <input
                    id="nickname"
                    type="text"
                    value={nickname}
                    onChange={(event) => setNickname(event.target.value)}
                    maxLength={30}
                    required
                    placeholder={text.nicknamePlaceholder}
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleLoadParticipant}
                  disabled={!matchedParticipant}
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-800 hover:border-primary-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {text.loadPrevious}
                </button>
              </div>
              {matchedParticipant && (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  {participantEditToken ? text.existingOwned : text.existingBlocked}
                </p>
              )}
            </Card>
          )}

          <Card hover={false} className="p-0 overflow-hidden">
            <div className="border-b border-neutral-200 px-4 py-3">
              <h2 className="text-base font-semibold text-neutral-900">
                {isClosed ? text.resultTitle : text.selectTitle}
              </h2>
              {!isClosed && (
                <p className="text-sm text-neutral-600 mt-1">{text.selectHelp}</p>
              )}
            </div>

            <div
              ref={showDateOverflow}
              className="m3-meet-dates hidden overflow-x-auto sm:block"
              onPointerMove={handleGridPointerMove}
              onPointerUp={handlePointerEnd}
              onPointerLeave={handlePointerEnd}
            >
              <div
                className="grid touch-auto select-none"
                style={{
                  minWidth: timeColumnWidth + dates.length * minDateWidth,
                  gridTemplateColumns: `${timeColumnWidth}px repeat(${dates.length}, minmax(0, 1fr))`,
                }}
              >
                <div className="sticky left-0 z-10 flex items-center justify-between bg-neutral-100 border-b border-r border-neutral-200 p-2 text-xs font-semibold text-neutral-600">
                  {text.time}
                  <span aria-hidden="true" className="m3-meet-direction" />
                </div>
                {dates.map((date) => (
                  <div
                    key={date}
                    className="border-b border-r border-neutral-200 bg-neutral-100 p-2 text-center text-xs font-semibold text-neutral-800"
                  >
                    {formatDateLabel(date, locale)}
                  </div>
                ))}

                {times.map((time) => (
                  <TimeRow
                    key={time}
                    time={time}
                    dates={dates}
                    availability={availability}
                    participantBySlot={participantBySlot}
                    readOnly={isClosed}
                    selectableTitle={text.selectableTitle}
                    selectedTitle={text.selectedTitle}
                    availableCountSuffix={text.availableCountSuffix}
                    locale={locale}
                    onPointerDown={handleSlotPointerDown}
                    onPointerEnter={handleSlotPointerEnter}
                    onToggle={handleSlotToggle}
                  />
                ))}
              </div>
            </div>

            <div className="sm:hidden">
              <div className="border-b border-neutral-200 bg-neutral-50 p-3">
                <label
                  htmlFor="mobile-date"
                  className="block text-xs font-semibold text-neutral-700 mb-2"
                >
                  {text.date}
                </label>
                <select
                  id="mobile-date"
                  value={mobileDate || dates[0] || ""}
                  onChange={(event) => setMobileDate(event.target.value)}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  {dates.map((date) => (
                    <option key={date} value={date}>
                      {formatDateLabel(date, locale)} · {formatSlotCount(selectedCountByDate.get(date) ?? 0, text)}
                    </option>
                  ))}
                </select>
              </div>

              <div
                className="grid touch-pan-y select-none"
                style={{
                  gridTemplateColumns: "72px minmax(0, 1fr)",
                }}
                onPointerMove={handleGridPointerMove}
                onPointerUp={handlePointerEnd}
                onPointerLeave={handlePointerEnd}
              >
                <div className="bg-neutral-100 border-b border-r border-neutral-200 p-2 text-xs font-semibold text-neutral-600">
                  {text.time}
                </div>
                <div className="border-b border-neutral-200 bg-neutral-100 p-2 text-center text-xs font-semibold text-neutral-800">
                  {formatDateLabel(mobileDate || dates[0] || "", locale)}
                </div>
                {times.map((time) => (
                  <TimeRow
                    key={time}
                    time={time}
                    dates={[mobileDate || dates[0] || ""]}
                    availability={availability}
                    participantBySlot={participantBySlot}
                    compact
                    readOnly={isClosed}
                    selectableTitle={text.selectableTitle}
                    selectedTitle={text.selectedTitle}
                    availableCountSuffix={text.availableCountSuffix}
                    locale={locale}
                    onPointerDown={handleSlotPointerDown}
                    onPointerEnter={handleSlotPointerEnter}
                    onToggle={handleSlotToggle}
                  />
                ))}
              </div>
            </div>
          </Card>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </p>
          )}
          {status && (
            <p
              role="status"
              className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700"
            >
              {status}
            </p>
          )}
          {storageUnavailable && (
            <p role="status" className="text-sm text-amber-700">
              {text.storageUnavailable}
            </p>
          )}

          {!isClosed && (
            <p className="text-sm text-neutral-700">
              {text.selectedCountPrefix}{" "}
              <strong className="font-semibold tabular-nums">{formatSlotCount(availability.size, text)}</strong>
            </p>
          )}

          {!isClosed && (
            <button
              type="submit"
              disabled={
                isSaving ||
                !nickname.trim() ||
                Boolean(matchedParticipant && !participantEditToken)
              }
              className="ui-button ui-button-primary w-full rounded-lg bg-primary-600 px-4 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-neutral-300"
            >
              {isSaving
                ? text.saving
                : matchedParticipant
                  ? text.overwriteAction
                  : text.saveAction}
            </button>
          )}
        </form>

        {!closedWithoutResponses && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card hover={false}>
              <h2 className="text-base font-semibold text-neutral-900 mb-3">
                {text.bestSlotsTitle}
              </h2>
              {bestSlots.length > 0 ? (
                <dl className="divide-y divide-neutral-200 text-sm">
                  {bestSlots.map(({ slot, count }) => (
                    <div
                      key={slot}
                      className="m3-meet-recommendation flex items-baseline justify-between gap-3 py-2"
                    >
                      <dt className="font-semibold text-neutral-900">
                        {formatMeetSlotLabel(slot, locale)}
                      </dt>
                      <dd className="shrink-0 font-medium tabular-nums text-primary-700">
                        {formatAvailableCount(count, text)}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-neutral-600">
                  {text.noSelectedSlots}
                </p>
              )}
            </Card>

            <Card hover={false}>
              <h2 className="text-base font-semibold text-neutral-900 mb-3">
                {text.participantsPrefix} {data.participants.length}
                {text.participantsSuffix}
              </h2>
              {data.participants.length > 0 ? (
                <dl className="divide-y divide-neutral-200 text-sm">
                  {data.participants.map((participant) => (
                    <div
                      key={participant.nickname}
                      className="flex items-baseline justify-between gap-3 py-2"
                    >
                      <dt className="min-w-0 break-words font-medium text-neutral-900">
                        {participant.nickname}
                      </dt>
                      <dd className="shrink-0 tabular-nums text-neutral-600">
                        {formatSlotCount(participant.availability.length, text)}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-neutral-600">{text.inviteEmpty}</p>
              )}
            </Card>
          </div>
        )}
      </div>

      <Modal isOpen={deleteConfirmOpen} title={text.deleteRoom}
        description={text.deleteConfirm} onClose={() => { if (!isDeleting) setDeleteConfirmOpen(false); }} size="sm">
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={isDeleting} onClick={() => setDeleteConfirmOpen(false)}>{text.cancel}</Button>
          <Button variant="danger" disabled={isDeleting} onClick={() => void deleteRoom()}>{isDeleting ? text.deletingRoom : text.deleteRoom}</Button>
        </div>
      </Modal>
      <Modal
        isOpen={overwriteConfirmOpen}
        title={text.overwriteTitle}
        description={text.overwriteDescription}
        onClose={() => setOverwriteConfirmOpen(false)}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm leading-6 text-neutral-600">
            {text.overwriteMessagePrefix} {formatSlotCount(availability.size, text)}
            {text.overwriteMessageSuffix}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setOverwriteConfirmOpen(false)}
              className="ui-button ui-button-secondary rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50"
            >
              {text.cancel}
            </button>
            <button
              type="button"
              onClick={() => void saveAvailability()}
              className="ui-button ui-button-primary rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700"
            >
              {text.overwrite}
            </button>
          </div>
        </div>
      </Modal>
    </Container>
  );
}

function getMeetRoomErrorMessage(
  payload: unknown,
  text: MeetRoomDictionary,
  fallback: string,
): string {
  const response =
    payload && typeof payload === "object"
      ? (payload as { code?: unknown; error?: unknown })
      : { error: payload };
  const code = typeof response.code === "string" ? response.code : "";
  const codeKey = meetRoomErrorCodeKeys[code];
  if (codeKey) return text.errors[codeKey];

  const error = response.error;
  if (typeof error !== "string") return fallback;

  const rateLimitSeconds = error.match(/요청이 많습니다\. (\d+)초/)?.[1];
  if (rateLimitSeconds) {
    return text.errors.rateLimited.replace("{seconds}", rateLimitSeconds);
  }

  const key = meetRoomErrorKeys[error];
  return key ? text.errors[key] : fallback;
}

function formatMeetSlotLabel(slot: string, locale: Locale): string {
  return formatDateTimeLabel(slot, locale, slot);
}

function formatSlotCount(count: number, text: MeetRoomDictionary): string {
  return `${count}${text.countSeparator}${countLabel(count, text.slotsUnit)}`;
}

function formatAvailableCount(count: number, text: MeetRoomDictionary): string {
  return `${count}${text.countSeparator}${text.availableCountSuffix}`;
}

function getParticipantTokenKey(roomId: string, normalizedNickname: string) {
  return `meet-participant-token:${roomId}:${normalizedNickname}`;
}
