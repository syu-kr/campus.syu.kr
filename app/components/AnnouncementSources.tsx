"use client";

import { useDictionary, useLocale } from "@/app/components/LocaleProvider";
import type { AnnouncementSourceStatus } from "@/types";

export function AnnouncementSources({ sources = [] }: { sources?: AnnouncementSourceStatus[] }) {
  const dictionary = useDictionary();
  const locale = useLocale();
  const text = dictionary.pages.announcements.collection;
  const needsReview = sources.length === 0 || sources.some((source) => source.status !== "fresh");
  const formatDate = new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : "en-US", {
    timeZone: "Asia/Seoul",
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <details className="mb-4 rounded-card border border-neutral-200 px-3 text-sm text-neutral-700">
      <summary className="m3-disclosure-trigger min-h-11 py-2 font-medium">
        <span>
          {text.title}
          {needsReview && <>{" "}<span className="ml-2 text-amber-800">{text.needsReview}</span></>}
        </span>
      </summary>
      {sources.length === 0 ? <p className="pb-3">{text.statuses.unknown}</p> : (
        <ul className="space-y-2 pb-3">
          {sources.map(({ category, status, lastSuccessAt }) => (
            <li key={category} className="flex flex-col sm:flex-row sm:flex-wrap sm:gap-x-3">
              <span><strong>{dictionary.home.notices[category]}</strong> · {text.statuses[status]}</span>
              <span className="text-neutral-600">
                {text.lastSuccessAt} · {lastSuccessAt && Number.isFinite(Date.parse(lastSuccessAt))
                  ? <time dateTime={lastSuccessAt}>{formatDate.format(new Date(lastSuccessAt))}</time>
                  : text.unknownTime}
              </span>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
