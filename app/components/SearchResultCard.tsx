"use client";

import { Fragment } from "react";
import Link from "next/link";
import type { AcademicSchedule, Announcement, PhoneNumber } from "@/types";
import type { SearchCategoryItem } from "@/lib/home";
import { getAnnouncementDetailPath, getPublicUispNoticeUrl } from "@/lib/announcement-path";
import { getSearchSnippet, highlightText } from "@/lib/search";
import { localizePath } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/routing";
import { formatDateRange, formatDateWithYear } from "@/lib/utils";
import { isPublicHoliday } from "@/app/features/academic/schedule-calendar";
import { useDictionary, useLocale } from "@/app/components/LocaleProvider";
import { Badge } from "./Badge";
import { AnnouncementAiSummary } from "./AnnouncementAiSummary";
import { PhoneCallButton } from "./PhoneCallButton";
import { getPhoneDisplayText } from "@/lib/phone";
import { useContentTranslation } from "./ContentTranslation";
import { announcementTranslationFields, splitPublicContentText } from "@/lib/content-translation";
import { trackCampusAnalytics } from "@/lib/campus-analytics";

interface SearchResultCardProps {
  item: SearchCategoryItem;
  query?: string;
}

export function SearchResultCard({ item, query = "" }: SearchResultCardProps) {
  if ("phone" in item && "department" in item) {
    return <PhoneSearchResultCard phone={item} query={query} />;
  }

  if ("startDate" in item) return <ScheduleSearchResultCard item={item} query={query} />;
  return <AnnouncementSearchResultCard announcement={item as Announcement} query={query} />;
}

// Unlike the monthly schedule, a search preview has no year heading.
function formatPreviewDates({ startDate, endDate }: AcademicSchedule, locale: Locale) {
  if (startDate === endDate) return formatDateRange(startDate, endDate, locale);
  const year = startDate.slice(0, 4);
  if (year !== endDate.slice(0, 4)) {
    return [startDate, endDate]
      .map(date => formatDateRange(date, date, locale))
      .join(locale === "ko" ? " ~ " : " - ");
  }
  const range = formatDateRange(startDate, endDate, locale);
  return locale === "ko" ? `${year}.${range}` : `${range}, ${year}`;
}

function ScheduleSearchResultCard({ item, query }: { item: AcademicSchedule; query: string }) {
  const dictionary = useDictionary(), locale = useLocale();
  const text = dictionary.pages.academicSchedule;
  const label = isPublicHoliday(item) ? dictionary.publicHolidays.label : item.category === "exam" ? text.exam : text.schedule;
  const description = item.description?.trim() === item.title.trim() ? undefined : item.description?.trim();
  const translation = useContentTranslation({ kind: "schedule", id: item.id }, { title: item.title, ...(description ? { description } : {}) });
  const title = translation.text("title", item.title);
  const detail = description && translation.text("description", description);
  return (
    <Link
      data-search-result-id={`schedule:${item.id}`}
      onClick={() => trackCampusAnalytics("site_search_result_click", "schedule")}
      href={{
        pathname: localizePath("/academic/schedule", locale),
        query: query ? { search: query } : undefined,
      }}
      className="flex items-start justify-between gap-3 px-4 py-3 first:rounded-t-card last:rounded-b-card hover:bg-neutral-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
      aria-label={title}
    >
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          {item.category === "exam" && <span className="size-2 shrink-0 rounded-full bg-red-500" aria-hidden="true" />}
          <h3 lang={translation.lang} className="wrap-anywhere font-semibold text-neutral-900">
            {highlightText(title, query)}
          </h3>
        </div>
        <p className="text-xs text-neutral-600">{formatPreviewDates(item, locale)}</p>
        {detail && detail.trim() !== title.trim() && (
          <p lang={translation.lang} className="mt-1 line-clamp-2 text-sm text-neutral-600">
            {highlightText(getSearchSnippet(detail, query), query)}
          </p>
        )}
      </div>
      <span className="text-xs font-semibold text-neutral-600">{label}</span>
    </Link>
  );
}

function AnnouncementSearchResultCard({ announcement, query }: { announcement: Announcement; query: string }) {
  const dictionary = useDictionary(), locale = useLocale();
  const isUisp = announcement.category === "uisp";
  const uispUrl = isUisp ? getPublicUispNoticeUrl(announcement.id) : undefined;
  const href = isUisp
    ? uispUrl ?? localizePath(getAnnouncementDetailPath(announcement.category, announcement.id), locale)
    : announcement.url;
  const internal = isUisp && !uispUrl;
  const parts = splitPublicContentText(announcement.content || "");
  const contentFields = announcement.aiSummary?.summary ? {} : Object.fromEntries(parts.map((part, index) => [`contentParts.${index}`, part]));
  const translation = useContentTranslation({ kind: "announcement", id: announcement.id, category: announcement.category }, { ...announcementTranslationFields(announcement), ...contentFields });
  const translatedContent = translation.translated ? parts.map((part, index) => translation.text(`contentParts.${index}`, part)).join("") : announcement.content;
  return (
    <article className="relative px-1 py-4 sm:px-4">
      {href && (
        <Link
          data-search-result-id={internal ? `announcement:${announcement.category}:${announcement.id}` : undefined}
          onClick={() => {
            trackCampusAnalytics("site_search_result_click", "announcement");
            if (!internal) trackCampusAnalytics("notice_source_open", announcement.category);
          }}
          href={href}
          prefetch={false}
          target={internal ? undefined : "_blank"}
          rel={internal ? undefined : "noopener noreferrer"}
          className="absolute inset-0 z-10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
          aria-label={translation.text("title", announcement.title)}
        >
          <span className="sr-only">{translation.text("title", announcement.title)}</span>
        </Link>
      )}
      <div className={href ? "pointer-events-none relative z-20" : "relative"}>
        {(announcement.isPinned || announcement.isImportant) && (
          <div className="flex flex-wrap items-center gap-2">
            {announcement.isPinned && <Badge color="red" size="sm">{dictionary.labels.pinned}</Badge>}
            {announcement.isImportant && <Badge color="yellow" size="sm">{dictionary.labels.important}</Badge>}
          </div>
        )}
        <h3 lang={translation.lang} className="line-clamp-2 text-base font-semibold leading-[1.65] text-neutral-900">
          {highlightText(translation.text("title", announcement.title), query)}
        </h3>
        {announcement.aiSummary?.summary ? (
          <AnnouncementAiSummary aiSummary={announcement.aiSummary} translation={translation} />
        ) : (
          <p lang={translation.lang} className="line-clamp-2 text-xs text-neutral-600">
            {highlightText(getSearchSnippet(translatedContent, query), query)}
          </p>
        )}
        <div className="flex items-center justify-between gap-3 text-xs text-neutral-500">
          <span>{formatDateWithYear(announcement.date)}</span>
          <span lang="ko" translate="no">{announcement.author}</span>
        </div>
      </div>
    </article>
  );
}

function PhoneSearchResultCard({
  phone,
  query,
}: {
  phone: PhoneNumber;
  query: string;
}) {
  const translation = useContentTranslation({ kind: "phone", id: phone.department }, { department: phone.department, ...(phone.description ? { description: phone.description } : {}) });

  return (
    <div className="flex items-center justify-between gap-3 p-4">
      <div className="min-w-0 flex-1">
        <h3 lang={translation.lang} className="font-semibold text-neutral-900">
          {highlightText(translation.text("department", phone.department), query)}
        </h3>
        <p className="text-sm text-neutral-600 mt-1 break-words">
          {getPhoneDisplayText(phone).split(", ").map((number, index) => (
            <Fragment key={`${number}-${index}`}>
              {index > 0 && ", "}
              <span className="inline-block max-w-full">{highlightText(number, query)}</span>
            </Fragment>
          ))}
        </p>
        {phone.description && (
          <p lang={translation.lang} className="mt-1 text-sm text-neutral-500 line-clamp-2">
            {highlightText(translation.text("description", phone.description), query)}
          </p>
        )}
      </div>
      <PhoneCallButton
        department={translation.text("department", phone.department)}
        phone={phone.phone}
        phoneNumbers={phone.phoneNumbers}
      />
    </div>
  );
}
