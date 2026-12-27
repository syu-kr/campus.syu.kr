"use client";

import { Container } from "@/app/components/Container";
import { buttonStyles } from "@/app/components/Button";

import { Card } from "@/app/components/Card";
import { useContentTranslation } from "@/app/components/ContentTranslation";
import { Icon } from "@/app/components/Icon";
import { LiveDataStatusBadge } from "@/app/components/LiveDataStatusBadge";
import { useDictionary, useLocale } from "@/app/components/LocaleProvider";
import { Modal } from "@/app/components/Modal";
import { Skeleton } from "@/app/components/Skeleton";
import { StateCard } from "@/app/components/StateCard";
import { SlidingIndicator } from "@/app/components/SlidingIndicator";
import { liveDataRetry } from "@/lib/live-data-query";
import { fetchJson } from "@/lib/fetch-json";
import {
  getLibrarySeason,
  getVisibleReadingRooms,
  isLibraryRoomVisible,
  LIBRARY_OPERATING_HOURS,
  type LibrarySeason,
  type ReadingRoom,
} from "@/lib/library";
import { getKoreaNow, getTodayInfo } from "@/lib/home";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import type { Dictionary } from "@/lib/i18n";
import type { LiveDataResponse } from "@/types/live-data";
import { getPublicContentAlias } from "@/lib/public-content-aliases";
import libraryAcademicTerms from "./academic-terms.json";

type LibraryDictionary = Dictionary["pages"]["library"];
type ReadingRoomStatusPayload = LiveDataResponse<ReadingRoom[]>;

function isValidReadingRoom(room: ReadingRoom) {
  return typeof room?.strRoomNm === "string" && room.strRoomNm.trim().length > 0
    && Number.isSafeInteger(room.strTotalSeat) && room.strTotalSeat >= 0
    && Number.isSafeInteger(room.strUseSeat) && room.strUseSeat >= 0 && room.strUseSeat <= room.strTotalSeat;
}

const EMPTY_READING_ROOM_STATUS: ReadingRoomStatusPayload = {
  success: false,
  source: "library-reading-room",
  data: [],
  timestamp: "",
  stale: false,
  sourceStatus: "fresh",
};

function getUsageStatus(percentage: number, text: LibraryDictionary) {
  if (percentage >= 66) {
    return { label: text.crowded, hint: text.legendRed, bar: "bg-red-600", badge: "bg-red-50 text-red-700" };
  }
  if (percentage >= 33) {
    return { label: text.normal, hint: text.legendOrange, bar: "bg-amber-500", badge: "bg-amber-50 text-amber-800" };
  }
  return { label: text.relaxed, hint: text.legendBlue, bar: "bg-primary-600", badge: "bg-primary-50 text-primary-700" };
}

const FINALS_LIBRARY_START = Date.parse("2026-11-30T18:00:00+09:00");
const FINALS_LIBRARY_END = Date.parse("2026-12-14T17:00:00+09:00");
const FINALS_LIBRARY_SOURCE = "https://www.instagram.com/p/DgUSUZyIxH9/?img_index=1";

function getLibrarySeasonAt(now: Date): LibrarySeason {
  return getLibrarySeason(
    getTodayInfo(now).dateStringDash,
    libraryAcademicTerms,
  );
}

export default function LibraryPageClient({ initialNowIso }: { initialNowIso: string }) {
  const dictionary = useDictionary();
  const locale = useLocale();
  const text = dictionary.pages.library;
  const [now, setNow] = useState(() => new Date(initialNowIso));
  const defaultSeason = getLibrarySeasonAt(now);
  const [selectedSeason, setSelectedSeason] = useState<LibrarySeason>(defaultSeason);
  const [expanded, setExpanded] = useState(false);
  const [seatMapUrl, setSeatMapUrl] = useState<string | null>(null);
  const [finalsNoticeOpen, setFinalsNoticeOpen] = useState(false);
  const operatingHoursHeading = useRef<HTMLHeadingElement>(null);
  const finalsHours = text.finalsHours;
  const showFinalsNotice = now.getTime() >= FINALS_LIBRARY_START
    && now.getTime() < FINALS_LIBRARY_END;

  useEffect(() => {
    let timer: number;
    const refreshClock = () => {
      const current = getKoreaNow();
      setNow(current);
      const currentTime = current.getTime();
      const nextBoundary = currentTime < FINALS_LIBRARY_START
        ? FINALS_LIBRARY_START
        : FINALS_LIBRARY_END;
      const delay = nextBoundary > currentTime
        ? Math.min(nextBoundary - currentTime, 60_000)
        : 60_000;
      timer = window.setTimeout(refreshClock, delay);
    };
    refreshClock();
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!showFinalsNotice && finalsNoticeOpen) {
      setFinalsNoticeOpen(false);
      if (document.activeElement === document.body) {
        operatingHoursHeading.current?.focus();
      }
    }
  }, [finalsNoticeOpen, showFinalsNotice]);

  const {
    data: readingRoomStatus = EMPTY_READING_ROOM_STATUS,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    ...liveDataRetry,
    queryKey: ["library-reading-rooms"],
    queryFn: async () => {
      const payload = await fetchJson<ReadingRoomStatusPayload>(
        "/api/library/reading-rooms",
        {
          timeoutMs: 6500,
          fallback: EMPTY_READING_ROOM_STATUS,
          throwOnError: true,
        },
      );

      // Seat map URLs are positional. Dropping invalid rows would shift the remaining links.
      if (payload?.success !== true || !Array.isArray(payload.data) || !payload.data.every(isValidReadingRoom)) {
        throw new Error(text.loadError);
      }

      return payload;
    },
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
  const rooms = getVisibleReadingRooms(readingRoomStatus.data);
  const showLoadError = isError && rooms.length === 0;
  // Preview two rooms on mobile and four on desktop.
  const previewRooms = expanded ? rooms : rooms.slice(0, 4);

  useEffect(() => {
    setSelectedSeason(defaultSeason);
  }, [defaultSeason]);

  const currentHours = LIBRARY_OPERATING_HOURS[selectedSeason];
  const hoursTranslation = useContentTranslation({ kind: "library", id: selectedSeason }, Object.fromEntries(currentHours.floors.flatMap((floor, floorIndex) => [
    [`floors.${floorIndex}.name`, floor.name],
    ...floor.rooms.flatMap((room, roomIndex) => isLibraryRoomVisible(room.name) ? [
      [`floors.${floorIndex}.rooms.${roomIndex}.name`, room.name],
      ...(room.note ? [[`floors.${floorIndex}.rooms.${roomIndex}.note`, room.note]] : []),
    ] : []),
  ])));
  return (
    <Container className="py-6 sm:py-8">
      <h1 className="text-2xl font-bold text-neutral-900 sm:text-3xl">
        {text.heading}
      </h1>

      <Card className="reading-room-card mb-6">
        <div className="mb-1 -mr-3 flex items-center justify-between gap-3">
          <h2 id="reading-room-heading" className="min-w-0 text-lg font-bold text-neutral-900">
            {text.readingRoomStatus}
          </h2>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-busy={isFetching}
            className={buttonStyles("ghost", "shrink-0 whitespace-nowrap px-3")}
          >
            <svg
              aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              className={isFetching ? "motion-safe:animate-spin" : undefined}
            >
              <path d="M3 11a9 9 0 1 1 2 7M3 5v6h6" />
            </svg>
            <span className="grid">
              <span aria-hidden="true" className="invisible col-start-1 row-start-1">{isFetching ? text.refresh : text.refreshing}</span>
              <span className="col-start-1 row-start-1">{isFetching ? text.refreshing : text.refresh}</span>
            </span>
          </button>
        </div>

        <div
          id="reading-rooms"
          role="region"
          aria-labelledby="reading-room-heading"
          aria-busy={isFetching}
        >
          {!isLoading && (
            <LiveDataStatusBadge
              className={showLoadError ? undefined : "mb-3"}
              locale={locale}
              sourceLabel={dictionary.liveData.sources.library}
              timestamp={readingRoomStatus.timestamp}
              stale={readingRoomStatus.stale}
              sourceStatus={isError ? "error" : readingRoomStatus.sourceStatus}
              errorMessage={showLoadError ? text.loadError : undefined}
            />
          )}
          {isLoading ? (
            <div className="py-3">
              <Skeleton count={2} height="44px" />
              <div className="mt-4 hidden lg:block"><Skeleton count={2} height="44px" /></div>
            </div>
          ) : showLoadError ? null : rooms.length === 0 ? (
            <StateCard type="info" message={text.emptySeats} />
          ) : (
            <ul className="divide-y divide-neutral-200">
              {previewRooms.map(({ room, sourceIndex, seatMapUrl }, index) => (
                <li key={sourceIndex} className={!expanded && index >= 2 ? "hidden lg:block" : undefined}>
                  <ReadingRoomRow
                    name={getPublicContentAlias(room.strRoomNm, locale)}
                    room={room}
                    text={text}
                    onViewSeats={seatMapUrl ? () => setSeatMapUrl(seatMapUrl) : undefined}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        {rooms.length > 2 && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls="reading-rooms"
            className={buttonStyles("ghost", `mt-1 w-full ${rooms.length <= 4 ? "lg:hidden" : ""}`)}
            onClick={() => setExpanded(value => !value)}
          >
            {expanded ? text.collapseRooms : text.showRooms.replace("{count}", String(rooms.length))}
            <Icon name="chevron-down" size={16} className={expanded ? "rotate-180" : undefined} />
          </button>
        )}
      </Card>

      {showFinalsNotice && (
        <>
          <Card className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-neutral-300">
            <div className="min-w-0">
              <h2 className="font-semibold text-neutral-900">{finalsHours.title}</h2>
              <p className="mt-1 text-sm text-neutral-700">{finalsHours.period}</p>
            </div>
            <button
              type="button"
              aria-haspopup="dialog"
              className={buttonStyles("secondary", "shrink-0 whitespace-nowrap")}
              onClick={() => setFinalsNoticeOpen(true)}
            >
              {finalsHours.details}
            </button>
          </Card>
          <Modal
            isOpen={finalsNoticeOpen}
            title={finalsHours.title}
            description={finalsHours.period}
            onClose={() => setFinalsNoticeOpen(false)}
            size="sm"
          >
            <ul className="list-disc space-y-2 pl-5 text-sm text-neutral-800">
              <li>{finalsHours.spaces}</li>
              <li>{finalsHours.sabbath}</li>
              <li>{finalsHours.sharingRoom}</li>
              <li>{finalsHours.seating}</li>
            </ul>
            <a
              href={FINALS_LIBRARY_SOURCE}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonStyles("secondary", "mt-4")}
            >
              {finalsHours.source}
            </a>
          </Modal>
        </>
      )}

      <section className="library-hours" aria-labelledby="library-hours-heading">
        <div className="flex items-center justify-between mb-4">
          <h2 id="library-hours-heading" ref={operatingHoursHeading} tabIndex={-1} className="text-lg font-bold text-neutral-900">
            {text.operatingHours}
          </h2>
          <div className="m3-selection-track flex gap-2" data-selection-tone="tonal">
            <SlidingIndicator value={selectedSeason} />
            <button
              type="button"
              onClick={() => setSelectedSeason("semester")}
              aria-pressed={selectedSeason === "semester"}
              data-selection-value="semester"
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                selectedSeason === "semester"
                  ? "bg-primary-600 text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              {text.semester}
            </button>
            <button
              type="button"
              onClick={() => setSelectedSeason("vacation")}
              aria-pressed={selectedSeason === "vacation"}
              data-selection-value="vacation"
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                selectedSeason === "vacation"
                  ? "bg-primary-600 text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              {text.vacation}
            </button>
          </div>
        </div>

        <div className="space-y-6">
          {currentHours.floors.map((floor, floorIdx) => (
            <Card key={floorIdx} className="border border-neutral-300">
              <h3 lang={hoursTranslation.lang} className="font-bold text-neutral-900 mb-4 text-lg">
                {hoursTranslation.text(`floors.${floorIdx}.name`, floor.name)}
              </h3>
              <div className="space-y-3">
                {floor.rooms.map((room, roomIdx) => isLibraryRoomVisible(room.name) && (
                  <div
                    key={roomIdx}
                    className="border-t border-neutral-200 pt-3 first:border-t-0 first:pt-0"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <h4 lang={hoursTranslation.lang} className="font-semibold text-neutral-900">
                        {hoursTranslation.text(`floors.${floorIdx}.rooms.${roomIdx}.name`, room.name)}
                      </h4>
                    </div>
                    <div className="library-room-schedule grid grid-cols-3 gap-3 mb-2 text-sm">
                      <div>
                        <span className="text-xs text-neutral-500">
                          {text.monThu}
                        </span>
                        <p className="font-medium text-neutral-900">
                          {formatScheduleValue(room.schedule["월-목"], text)}
                        </p>
                      </div>
                      <div>
                        <span className="text-xs text-neutral-500">
                          {text.friday}
                        </span>
                        <p className="font-medium text-neutral-900">
                          {formatScheduleValue(room.schedule["금"], text)}
                        </p>
                      </div>
                      <div>
                        <span className="text-xs text-neutral-500">
                          {text.sunday}
                        </span>
                        <p className="font-medium text-neutral-900">
                          {formatScheduleValue(
                            room.schedule["일"] || "휴관",
                            text,
                          )}
                        </p>
                      </div>
                    </div>
                    {room.note && (
                      <p lang={hoursTranslation.lang} className="text-xs text-yellow-700 bg-yellow-50 px-2 py-1 rounded">
                        {hoursTranslation.text(`floors.${floorIdx}.rooms.${roomIdx}.note`, room.note)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>

        <div className="mt-5">
          <h3 className="font-semibold text-neutral-900 mb-3">
            {text.noticesTitle}
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-700">
            <li>{text.noticeHoliday}</li>
            <li>{text.noticeSchedule}</li>
          </ul>
        </div>
      </section>

      <Card className="mb-6">
        <h2 className="text-lg font-bold text-neutral-900 mb-4">
          {text.facilitiesTitle}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm">{text.facilityLoan}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm">{text.facilityPc}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm">{text.facilityDatabase}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm">{text.facilityPrint}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm">{text.facilityLounge}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm">{text.facilityRestroom}</span>
          </div>
        </div>
      </Card>

      <Card className="border border-neutral-200 bg-white" hover={false}>
        <h2 className="text-lg font-bold text-neutral-900 mb-4">
          {text.guideTitle}
        </h2>
        <div className="space-y-3 text-sm">
          <div>
            <h3 className="font-semibold text-neutral-900 mb-1">
              {text.loanTitle}
            </h3>
            <p className="text-neutral-700">{text.loanDescription}</p>
          </div>
          <div>
            <h3 className="font-semibold text-neutral-900 mb-1">
              {text.readingRoomUseTitle}
            </h3>
            <p className="text-neutral-700">
              {text.readingRoomUseDescription}
            </p>
          </div>
        </div>
      </Card>

      <Modal
        isOpen={Boolean(seatMapUrl)}
        title={text.seatStatusTitle}
        onClose={() => setSeatMapUrl(null)}
        size="lg"
        bodyClassName="flex flex-col p-0"
      >
        {seatMapUrl && (
          <>
            <iframe
              src={seatMapUrl}
              className="h-[70vh] min-h-48 w-full border-0"
              title={text.seatStatusIframeTitle}
            />
            <div className="shrink-0 border-t border-neutral-200 p-3">
              <p className="text-sm text-neutral-600">{text.externalSeatMapHelp}</p>
              <a
                href={seatMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonStyles("secondary", "mt-2 w-full")}
              >
                {text.openInNewTab}
              </a>
            </div>
          </>
        )}
      </Modal>
    </Container>
  );
}

function ReadingRoomRow({ name, room, text, onViewSeats }: {
  name: string;
  room: ReadingRoom;
  text: LibraryDictionary;
  onViewSeats?: () => void;
}) {
  const { strUseSeat: used, strTotalSeat: total } = room;
  const percent = total > 0 ? Math.round((used / total) * 100) : 0;
  const status = getUsageStatus(percent, text);
  const descriptionId = useId();
  const details = (
    <>
      <strong className="min-w-0 [overflow-wrap:anywhere]">{name}</strong>
      {total > 0 ? (
        <>
          <span id={descriptionId} className="reading-room-usage flex items-center gap-3 text-sm tabular-nums">
            <span className="reading-room-count text-neutral-600">
              <b className="text-neutral-900">{used}</b> / {total}{text.seatsUsed}
            </span>
            <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200">
              <span className={`block h-full rounded-full ${status.bar}`} style={{ width: `${percent}%` }} />
            </span>
            <span className="w-10 text-right font-medium text-neutral-600">{percent}%</span>
          </span>
          <span
            id={`${descriptionId}-status`}
            title={status.hint}
            className={`reading-room-status rounded-full px-2.5 py-1 text-xs font-semibold ${status.badge}`}
          >
            {status.label}
          </span>
        </>
      ) : (
        <span id={descriptionId} className="reading-room-usage text-sm text-neutral-600">{text.seatsCheckNeeded}</span>
      )}
    </>
  );

  if (!onViewSeats) return <div className="reading-room-row">{details}</div>;
  return (
    <button
      type="button"
      className="reading-room-row"
      aria-label={`${name} ${text.viewSeats}`}
      aria-describedby={total > 0 ? `${descriptionId} ${descriptionId}-status` : descriptionId}
      aria-haspopup="dialog"
      onClick={onViewSeats}
    >
      {details}
      <span className="reading-room-action flex items-center gap-1 whitespace-nowrap text-sm font-medium text-primary-600">
        <span>{text.viewSeats}</span>
        <Icon name="chevron-right" size={16} />
      </span>
    </button>
  );
}

function formatScheduleValue(value: string, text: LibraryDictionary) {
  return value === "휴관" ? text.closed : value;
}
