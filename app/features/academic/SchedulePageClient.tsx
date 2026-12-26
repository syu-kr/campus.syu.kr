"use client";

import { Container } from "@/app/components/Container";
import { Button, buttonStyles } from "@/app/components/Button";
import { Card } from "@/app/components/Card";
import { PublicContentTranslation } from "@/app/components/ContentTranslation";
import { Skeleton } from "@/app/components/Skeleton";
import { StateCard } from "@/app/components/StateCard";
import { SourceAttribution } from "@/app/components/SourceAttribution";
import { Icon } from "@/app/components/Icon";
import { useQuery } from "@tanstack/react-query";
import { fetchAcademicSchedules, fetchPublicHolidays } from "@/lib/api";
import { emptyPublicHolidays, formatPublicHolidayName, getPublicHoliday, mergePublicHolidays } from "@/lib/public-holidays";
import { getKoreaNow, getTodayInfo } from "@/lib/home";
import { formatDateRange } from "@/lib/utils";
import { Fragment, useState, useMemo, useEffect } from "react";
import { useDictionary, useLocale } from "@/app/components/LocaleProvider";
import { useUrlSearch } from "@/lib/use-url-search";
import type { AcademicSchedule, AnswerSource } from "@/types";
import type { PublicHolidaySnapshot } from "@/types/public-holidays";
import { buildScheduleCalendar, calendarDaySchedules, calendarLabels, isPublicHoliday } from "./schedule-calendar";
import "./academic-schedule.css";
import "@/app/components/page-motion.css";

const THIRTY_MINUTES = 30 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;
const FIVE_MINUTES = 5 * 60 * 1000;

function scheduleKind(schedule: AcademicSchedule) {
  return isPublicHoliday(schedule) ? "holiday" : schedule.category === "exam" ? "exam" : "schedule";
}

type SchedulePageClientProps = {
  initialDateStringDot: string;
  initialNowIso: string;
  initialSchedules: AcademicSchedule[];
  initialPublicHolidays?: PublicHolidaySnapshot;
};

export default function SchedulePageClient({
  initialDateStringDot,
  initialNowIso,
  initialSchedules,
  initialPublicHolidays,
}: SchedulePageClientProps) {
  const dictionary = useDictionary();
  const locale = useLocale();
  const text = dictionary.pages.academicSchedule;
  const holidayText = dictionary.publicHolidays;
  const scheduleTitle = (schedule: AcademicSchedule) => isPublicHoliday(schedule)
    ? schedule.title.split(" · ").map(name => formatPublicHolidayName(name, locale)).join(" · ")
    : schedule.title;
  const [now, setNow] = useState(() => new Date(initialNowIso));
  const { data: academicSchedules, isLoading, isError, refetch } = useQuery({
    queryKey: ["schedules"],
    queryFn: () => fetchAcademicSchedules(),
    initialData: initialSchedules,
    staleTime: THIRTY_MINUTES,
    gcTime: ONE_HOUR,
  });
  const {
    data: holidaySnapshot,
    isError: publicHolidaysError,
    refetch: refetchPublicHolidays,
  } = useQuery({
    queryKey: ["public-holidays"],
    queryFn: () => fetchPublicHolidays(),
    initialData: initialPublicHolidays,
    staleTime: FIVE_MINUTES,
    refetchInterval: FIVE_MINUTES,
  });
  useEffect(() => {
    setNow(getKoreaNow());
    const timer = setInterval(() => setNow(getKoreaNow()), 60 * 1000);
    return () => clearInterval(timer);
  }, [academicSchedules, holidaySnapshot]);
  const publicHolidays = useMemo(() => {
    const snapshot = holidaySnapshot ?? emptyPublicHolidays();
    return publicHolidaysError ? { ...snapshot, stale: true } : snapshot;
  }, [holidaySnapshot, publicHolidaysError]);
  const schedules = useMemo(
    () => mergePublicHolidays(academicSchedules ?? [], publicHolidays),
    [academicSchedules, publicHolidays],
  );
  const todayInfo = getTodayInfo(now);
  const thisMonthKey = todayInfo.dateStringDot.slice(0, 7);
  const holidayInfo = getPublicHoliday(todayInfo.dateStringDash, publicHolidays, now);
  const holidayCovered = publicHolidays.years.includes(Number(todayInfo.dateStringDash.slice(0, 4)));
  const sources: AnswerSource[] = [
    {
      name: text.title,
      url: "https://www.syu.ac.kr/academic/major-schedule/",
      note: isError ? dictionary.home.dashboard.loadFailedMessage : undefined,
    },
    {
      name: holidayText.source,
      url: publicHolidays.sourceUrl,
      note: !holidayCovered ? holidayText.unavailable : holidayInfo.isStale ? holidayText.stale : undefined,
    },
  ];

  const initialMonth = useMemo(
    () => parseDateStringDot(initialDateStringDot),
    [initialDateStringDot],
  );
  const [selectedDate, setSelectedDate] =
    useState<string | null>(initialDateStringDot);
  const [currentMonth, setCurrentMonth] = useState(
    () => new Date(initialMonth.getFullYear(), initialMonth.getMonth()),
  );
  const [searchQuery, setSearchQuery] = useUrlSearch();
  const monthHolidayInfo = getPublicHoliday(
    `${currentMonth.getFullYear()}.${String(currentMonth.getMonth() + 1).padStart(2, "0")}.01`,
    publicHolidays,
    now,
  );
  const hasMonthHolidayCoverage = Boolean(
    publicHolidays?.lastSuccessAt &&
    publicHolidays.years.includes(currentMonth.getFullYear()),
  );
  const groupedByMonth = useMemo(() => {
    if (!schedules) return {};

    const months: Record<string, typeof schedules> = {};
    schedules.forEach((schedule) => {
      const monthKey = schedule.startDate.substring(0, 7);
      if (!months[monthKey]) {
        months[monthKey] = [];
      }
      months[monthKey].push(schedule);
    });

    return months;
  }, [schedules]);

  const selectedDateSchedules = selectedDate ? calendarDaySchedules(schedules, selectedDate) : [];

  const weeks = useMemo(
    () => buildScheduleCalendar(currentMonth.getFullYear(), currentMonth.getMonth(), schedules),
    [currentMonth, schedules],
  );
  const selectedDateLabel = selectedDate
    ? formatDateRange(selectedDate, selectedDate, locale)
    : "";
  const selectedDateTitle = `${text.selectedDatePrefix}${selectedDateLabel}${text.selectedDateSuffix}`;
  const currentMonthLabel =
    locale === "ko"
      ? `${currentMonth.getFullYear()}년 ${String(currentMonth.getMonth() + 1).padStart(2, "0")}월`
      : currentMonth.toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
        });
  const formatItemCount = (count: number) =>
    `${text.itemCountPrefix}${count}${text.itemCountSuffix}`;
  const getScheduleTypeLabel = (schedule: AcademicSchedule) =>
    isPublicHoliday(schedule) ? holidayText.label : schedule.category === "exam" ? text.exam : text.schedule;

  return (
    <Container className="m3-schedule-page pb-6 sm:py-8">
      <div className="mb-4 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 mb-2">
          {text.title}
        </h1>
        <p className="text-neutral-600">{text.description}</p>
      </div>

      {isError && (
        <StateCard
          type="error"
          className="mb-6"
          title={dictionary.home.dashboard.loadFailedTitle}
          message={dictionary.home.dashboard.loadFailedMessage}
          action={
            <Button
              onClick={() => refetch()}
            >
              {dictionary.home.dashboard.retry}
            </Button>
          }
        />
      )}

      {isLoading ? (
        <Skeleton count={4} height="100px" />
      ) : isError && (!schedules || schedules.length === 0) ? null : (
        <div className="space-y-6">
          <Card className="m3-schedule-calendar sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                aria-label={text.previousMonth}
                onClick={() =>
                  setCurrentMonth(
                    new Date(
                      currentMonth.getFullYear(),
                      currentMonth.getMonth() - 1,
                    ),
                  )
                }
                className={buttonStyles("secondary", "m3-icon-button")}
              >
                <Icon name="chevron-right" size={22} className="rotate-180" />
              </button>
              <h2 className="text-lg font-semibold text-neutral-900">
                {currentMonthLabel}
              </h2>
              <button
                type="button"
                aria-label={text.nextMonth}
                onClick={() =>
                  setCurrentMonth(
                    new Date(
                      currentMonth.getFullYear(),
                      currentMonth.getMonth() + 1,
                    ),
                  )
                }
                className={buttonStyles("secondary", "m3-icon-button")}
              >
                <Icon name="chevron-right" size={22} />
              </button>
            </div>
            <div className="m3-calendar-weekdays" aria-hidden="true">
              {text.weekDays.map((day) => <span key={day}>{day}</span>)}
            </div>
            <div className="m3-calendar-month-grid" data-motion-phase={currentMonth.getMonth() % 2}>
              {weeks.map(({ dates, segments, laneCount, mobileLanes }, index) => (
                <div
                  key={index}
                  className="m3-calendar-week"
                  style={{ gridTemplateRows: laneCount ? `2.375rem repeat(${laneCount}, auto)` : "44px" }}
                >
                  {dates.map((date, i) => {
                    if (!date) return null;
                    const column = i + 1;
                    const active = segments.filter(s => s.startColumn <= column && column <= s.endColumn);
                    const holiday = active.find(s => isPublicHoliday(s.schedule));
                    const school = active.filter(s => !isPublicHoliday(s.schedule));
                    const hidden = active.filter(s => s.lane > mobileLanes).length;
                    const label = [
                      formatDateRange(date, date, locale),
                      ...(holiday ? [`${holidayText.label}: ${scheduleTitle(holiday.schedule)}`] : []),
                      ...school.map(({ schedule }) => `${getScheduleTypeLabel(schedule)}: ${schedule.title}`),
                    ];
                    return (
                      <Fragment key={date}>
                        <button
                          type="button"
                          className="m3-calendar-day"
                          data-slot="calendar-day"
                          style={{ gridColumn: column }}
                          aria-label={label.join(", ")}
                          aria-pressed={selectedDate === date}
                          aria-current={date === todayInfo.dateStringDot ? "date" : undefined}
                          onClick={() => setSelectedDate(date)}
                          data-holiday={holiday ? true : undefined}
                        >
                          <span className="m3-calendar-number">{Number(date.slice(-2))}</span>
                        </button>
                        {hidden > 0 && (
                          <span
                            aria-hidden="true"
                            className="m3-calendar-more"
                            style={{ gridColumn: column, gridRow: mobileLanes + 2 }}
                          >
                            +{hidden}
                          </span>
                        )}
                      </Fragment>
                    );
                  })}
                  {segments.map(({ schedule, startColumn, endColumn, lane, continuesBefore, continuesAfter }) => (
                    <div
                      key={`${schedule.id}-${startColumn}`}
                      className="m3-calendar-band"
                      aria-hidden="true"
                      data-kind={scheduleKind(schedule)}
                      data-overflow={lane > mobileLanes || undefined}
                      data-before={continuesBefore || undefined}
                      data-after={continuesAfter || undefined}
                      data-single={schedule.startDate === schedule.endDate || undefined}
                      style={{ gridColumn: `${startColumn} / ${endColumn + 1}`, gridRow: lane + 1 }}
                    >
                      <PublicContentTranslation
                        source={{ kind: "schedule", id: schedule.id }}
                        content={isPublicHoliday(schedule) ? {} : { title: schedule.title }}
                      >
                        {translation => {
                          const title = translation.text("title", scheduleTitle(schedule));
                          const { long, short } = calendarLabels(title);
                          return (
                            <span lang={isPublicHoliday(schedule) ? locale : translation.lang}>
                              {short === long ? long : (
                                <>
                                  <span className="m3-calendar-full">{long}</span>
                                  <span className="m3-calendar-short">{short}</span>
                                </>
                              )}
                            </span>
                          );
                        }}
                      </PublicContentTranslation>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            {(monthHolidayInfo.status === "unknown" || monthHolidayInfo.isStale || publicHolidaysError) && (
              <p role="status" className="mt-3 text-xs leading-relaxed text-amber-800">
                {!hasMonthHolidayCoverage ? holidayText.unavailable : holidayText.stale}
                {publicHolidaysError && (
                  <Button variant="secondary" onClick={() => refetchPublicHolidays()} className="ml-2">
                    {dictionary.home.dashboard.retry}
                  </Button>
                )}
              </p>
            )}
            {selectedDate && (
              <div className="m3-schedule-selected" aria-live="polite" aria-atomic="true">
                <h3 className="text-sm font-semibold">
                  {selectedDateTitle} ({selectedDateSchedules.length})
                </h3>
                {selectedDateSchedules.length === 0 && (
                  <p className="text-sm text-neutral-600">{text.noSchedulesOnDate}</p>
                )}
                {selectedDateSchedules.map(schedule => (
                  <div className="m3-schedule-entry" key={schedule.id} data-kind={scheduleKind(schedule)}>
                    <div>
                      <span className="sr-only">{getScheduleTypeLabel(schedule)} </span>
                      <PublicContentTranslation
                        source={{ kind: "schedule", id: schedule.id }}
                        content={isPublicHoliday(schedule) ? {} : { title: schedule.title }}
                      >
                        {translation => (
                          <span lang={isPublicHoliday(schedule) ? locale : translation.lang}>
                            {translation.text("title", scheduleTitle(schedule))}
                          </span>
                        )}
                      </PublicContentTranslation>
                    </div>
                    <span className="text-xs text-neutral-600">
                      {formatDateRange(schedule.startDate, schedule.endDate, locale)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <div className="m3-schedule-search flex items-center gap-2 mb-4">
              <input
                type="text"
                placeholder={text.searchPlaceholder}
                aria-label={text.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-w-0 flex-1 px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              {searchQuery && (
                <Button
                  variant="ghost"
                  onClick={() => setSearchQuery("")}
                  className="m3-icon-button shrink-0"
                  title={text.resetSearch}
                  aria-label={text.resetSearch}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg>
                </Button>
              )}
            </div>

            {!searchQuery.trim() && Boolean(groupedByMonth[thisMonthKey]?.length) && (
              <a
                href={`#schedule-month-${thisMonthKey.replace(".", "-")}`}
                className={buttonStyles("secondary", "mt-2")}
              >
                {text.currentMonthSchedules}
              </a>
            )}

            {searchQuery.trim().length > 0 && (
              <div className="space-y-6 mt-4">
                {(() => {
                  const filteredSchedules = schedules
                    ? schedules.filter((schedule) =>
                        schedule.title
                          .toLowerCase()
                          .includes(searchQuery.trim().toLowerCase()),
                      )
                    : [];

                  if (filteredSchedules.length === 0) {
                    return (
                      <div className="text-center py-6">
                        <p className="text-sm text-neutral-600">
                          {text.noSearchResults}
                        </p>
                      </div>
                    );
                  }

                  const searchGroupedByMonth: Record<string, typeof schedules> =
                    {};
                  filteredSchedules.forEach((schedule) => {
                    const monthKey = schedule.startDate.substring(0, 7);
                    if (!searchGroupedByMonth[monthKey]) {
                      searchGroupedByMonth[monthKey] = [];
                    }
                    searchGroupedByMonth[monthKey].push(schedule);
                  });

                  return Object.entries(searchGroupedByMonth)
                    .sort()
                    .map(([month, items]) => (
                      <div key={month}>
                        <div className="flex items-center gap-3 mb-3 pb-2 border-b border-neutral-200">
                          <h3 className="text-sm font-semibold text-neutral-900">
                            {month}
                          </h3>
                          <span className="text-xs text-neutral-600">
                            ({formatItemCount(items?.length || 0)})
                          </span>
                        </div>
                        <div className="space-y-2">
                          {items?.map((schedule) => (
                            <Card key={schedule.id} className="p-3">
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    {schedule.category === "exam" && (
                                      <span className="inline-block w-2 h-2 rounded-full bg-red-500"></span>
                                    )}
                                    <PublicContentTranslation source={{ kind: "schedule", id: schedule.id }} content={schedule.id.startsWith("public-holiday-") ? {} : { title: schedule.title }}>{translation => <h4 lang={schedule.id.startsWith("public-holiday-") ? locale : translation.lang} className="font-medium text-sm text-neutral-900">{translation.text("title", scheduleTitle(schedule))}</h4>}</PublicContentTranslation>
                                  </div>
                                  <p className="text-xs text-neutral-600">
                                    {formatDateRange(
                                      schedule.startDate,
                                      schedule.endDate,
                                      locale,
                                    )}
                                  </p>
                                </div>
                                <div className="text-xs font-semibold text-neutral-600">
                                  {getScheduleTypeLabel(schedule)}
                                </div>
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    ));
                })()}
              </div>
            )}
          </Card>

          {!searchQuery.trim() && <div className="space-y-6">
            {Object.entries(groupedByMonth)
              .sort()
              .map(([month, items]) => (
                <div key={month}>
                  <div className="flex items-center gap-3 mb-4 pb-3 border-b border-neutral-300">
                    <h2
                      id={`schedule-month-${month.replace(".", "-")}`}
                      tabIndex={-1}
                      className="scroll-mt-24 text-lg font-semibold text-neutral-900"
                    >
                      {month}
                    </h2>
                    <span className="text-sm text-neutral-600">
                      ({formatItemCount(items?.length || 0)})
                    </span>
                  </div>
                  <div className="space-y-3">
                    {items?.map((schedule) => (
                      <Card key={schedule.id}>
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              {schedule.category === "exam" && (
                                <span className="inline-block w-2 h-2 rounded-full bg-red-500"></span>
                              )}
                              <PublicContentTranslation source={{ kind: "schedule", id: schedule.id }} content={schedule.id.startsWith("public-holiday-") ? {} : { title: schedule.title }}>{translation => <h3 lang={schedule.id.startsWith("public-holiday-") ? locale : translation.lang} className="font-semibold text-neutral-900">{translation.text("title", scheduleTitle(schedule))}</h3>}</PublicContentTranslation>
                            </div>
                            <p className="text-xs text-neutral-600 mb-2">
                              {formatDateRange(
                                schedule.startDate,
                                schedule.endDate,
                                locale,
                              )}
                            </p>
                          </div>
                          <div className="text-xs font-semibold text-neutral-600">
                            {getScheduleTypeLabel(schedule)}
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}
          </div>}
        </div>
      )}
      <SourceAttribution sources={sources} />
    </Container>
  );
}

function parseDateStringDot(value: string) {
  const [year = "", month = "1", date = "1"] = value.split(".");
  const parsedDate = new Date(
    Number(year) || new Date().getFullYear(),
    Math.max(Number(month) - 1, 0),
    Number(date) || 1,
  );

  return Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
}
