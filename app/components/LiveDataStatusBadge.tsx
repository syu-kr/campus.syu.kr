"use client";

import type { Locale } from "@/lib/i18n";
import type { LiveDataSourceStatus } from "@/types/live-data";
import { useDictionary } from "@/app/components/LocaleProvider";
import { Icon } from "./Icon";
import clsx from "clsx";

interface LiveDataStatusBadgeProps {
  locale: Locale;
  sourceLabel?: string;
  timestamp?: string | Date | null;
  stale?: boolean;
  sourceStatus?: LiveDataSourceStatus;
  errorMessage?: string;
  className?: string;
}

const STATUS_STYLES: Record<Exclude<LiveDataSourceStatus, "fresh">, string> = {
  partial: "border-amber-200 bg-amber-50 text-amber-800",
  stale: "border-amber-200 bg-amber-50 text-amber-800",
  error: "border-red-200 bg-red-50 text-red-700",
};

export function LiveDataStatusBadge({
  locale,
  sourceLabel,
  timestamp,
  stale = false,
  sourceStatus,
  errorMessage,
  className,
}: LiveDataStatusBadgeProps) {
  const text = useDictionary().liveData;
  const status = sourceStatus === "error" ? "error" : stale || sourceStatus === "stale" ? "stale" : sourceStatus === "partial" ? "partial" : "fresh";
  if (status === "fresh") return null;
  const formattedTime = formatTimestamp(timestamp, locale, text.unavailable);
  const showError = status === "error" && Boolean(errorMessage);

  return (
    <div
      className={clsx(
        "@container flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500",
        className,
      )}
      role={showError ? "alert" : undefined}
      aria-live={showError ? undefined : "polite"}
    >
      {showError ? (
        <span className="flex basis-full items-start gap-2 text-sm text-red-700">
          <Icon name="alert-circle" size={18} className="mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </span>
      ) : (
        <span
          className={clsx(
            "inline-flex items-center rounded-full border px-2 py-0.5 font-semibold",
            STATUS_STYLES[status],
          )}
        >
          {text.statuses[status]}
        </span>
      )}
      <span>
        {text.updated}: {formattedTime}
      </span>
      {sourceLabel && (
        <span className="basis-full @lg:basis-auto @lg:border-s @lg:border-neutral-300 @lg:ps-2">
          {text.source}: {sourceLabel}
        </span>
      )}
    </div>
  );
}

function formatTimestamp(
  timestamp: string | Date | null | undefined,
  locale: Locale,
  unavailable: string,
) {
  if (!timestamp) return unavailable;

  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return unavailable;

  return date.toLocaleTimeString(locale === "ko" ? "ko-KR" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Seoul",
  });
}
