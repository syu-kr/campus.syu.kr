"use client";

import { Container } from "@/app/components/Container";
import { buttonStyles } from "@/app/components/Button";

import { Card } from "@/app/components/Card";
import { useContentTranslation } from "@/app/components/ContentTranslation";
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
import { useEffect, useRef, useState } from "react";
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

function getUsageColor(percentage: number): string {
  if (percentage >= 66) return "bg-red-600"; // 2/3 이상
  if (percentage >= 33) return "bg-yellow-500"; // 1/3 이상
  return "bg-primary-600"; // 1/3 미만
}

function getUsageLabel(percentage: number, text: LibraryDictionary): string {
  if (percentage >= 66) return text.crowded;
  if (percentage >= 33) return text.normal;
  return text.relaxed;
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
  // Show two complete rows at either column count. Keep the loading space
  // reserved, but let long names and translated controls grow naturally.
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
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 mb-2">
          {text.title}
        </h1>
        <p className="text-neutral-600">{text.description}</p>
      </div>

      <Card className="mb-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="reading-room-heading" className="min-w-0 text-lg font-bold text-neutral-900">
            {text.readingRoomStatus}
          </h2>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-busy={isFetching}
            className={buttonStyles("secondary", "shrink-0 whitespace-nowrap")}
          >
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
          className="min-h-64"
        >
          {!isLoading && (
            <LiveDataStatusBadge
              className="mb-3"
              locale={locale}
              sourceLabel={dictionary.liveData.sources.library}
              timestamp={readingRoomStatus.timestamp}
              stale={readingRoomStatus.stale}
              sourceStatus={isError ? "error" : readingRoomStatus.sourceStatus}
            />
          )}
          {isLoading ? (
            <Skeleton count={3} height="60px" />
          ) : rooms.length === 0 ? (
            <StateCard type={isError ? "error" : "info"} message={isError ? text.loadError : text.emptySeats} />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {previewRooms.map(({ room, sourceIndex, seatMapUrl: roomSeatMapUrl }, index) => {
                const hasValidSeatTotal = room.strTotalSeat > 0;
                const usagePercent = hasValidSeatTotal
                  ? Math.min(
                      100,
                      Math.max(
                        0,
                        Math.round((room.strUseSeat / room.strTotalSeat) * 100),
                      ),
                    )
                  : 0;
                return (
                  <div key={sourceIndex} className={!expanded && index >= 2 ? "hidden lg:block" : undefined}>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-neutral-900">
                          {getPublicContentAlias(room.strRoomNm, locale)}
                        </strong>
                        {roomSeatMapUrl && (
                          <button
                            type="button"
                            onClick={() => setSeatMapUrl(roomSeatMapUrl)}
                            className={buttonStyles("secondary")}
                          >
                            {text.viewSeats}
                          </button>
                        )}
                      </div>
                      <span className="ml-auto text-right text-sm font-semibold text-neutral-700">
                        {hasValidSeatTotal ? (
                          <>
                            {room.strUseSeat}/{room.strTotalSeat}
                            <span className="ml-1 text-neutral-500">
                              ({usagePercent}%,{" "}
                              {getUsageLabel(usagePercent, text)})
                            </span>
                          </>
                        ) : (
                          text.seatsCheckNeeded
                        )}
                      </span>
                    </div>
                    <div className="w-full bg-neutral-200 rounded h-2">
                      <div
                        className={`${getUsageColor(usagePercent)} h-2 rounded transition-all`}
                        style={{ width: `${usagePercent}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-4 flex min-h-12 items-center justify-between gap-2 text-xs text-neutral-500">
          <div>
            <p>• {text.legendBlue}</p>
            <p>• {text.legendOrange}</p>
            <p>• {text.legendRed}</p>
          </div>
          {rooms.length > 2 && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls="reading-rooms"
              className={buttonStyles("ghost", rooms.length <= 4 ? "shrink-0 lg:hidden" : "shrink-0")}
              onClick={() => setExpanded(value => !value)}
            >
              {expanded ? text.collapseRooms : text.showRooms.replace("{count}", String(rooms.length))}
            </button>
          )}
        </div>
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

      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 ref={operatingHoursHeading} tabIndex={-1} className="text-lg font-bold text-neutral-900">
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
                    <div className="grid grid-cols-3 gap-3 mb-2 text-sm">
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

        <Card className="mt-6 bg-neutral-50 border border-neutral-300">
          <h3 className="font-semibold text-neutral-900 mb-3">
            {text.noticesTitle}
          </h3>
          <ul className="text-sm text-neutral-700 space-y-1">
            <li>• {text.noticeHoliday}</li>
            <li>• {text.noticeStudyRoom}</li>
            <li>• {text.noticeSchedule}</li>
          </ul>
        </Card>
      </div>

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
        bodyClassName="p-0"
      >
        {seatMapUrl && (
          <>
            <iframe
              src={seatMapUrl}
              className="h-[70vh] w-full border-0"
              title={text.seatStatusIframeTitle}
            />
            <div className="border-t border-neutral-200 p-3 text-xs text-neutral-600">
              {text.externalSeatMapPrefix}{" "}
              <a
                href={seatMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary-600 hover:text-primary-700"
              >
                {text.openInNewTab}
              </a>
              {text.externalSeatMapSuffix}
            </div>
          </>
        )}
      </Modal>
    </Container>
  );
}

function formatScheduleValue(value: string, text: LibraryDictionary) {
  return value === "휴관" ? text.closed : value;
}
