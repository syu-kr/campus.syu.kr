"use client";

import { memo } from "react";
import Link from "next/link";
import { Announcement } from "@/types";
import { Card } from "./Card";
import { Badge } from "./Badge";
import {
  getCategoryLabel,
  getCategoryColor,
  formatDateWithYear,
} from "@/lib/utils";
import { useDictionary, useLocale } from "@/app/components/LocaleProvider";
import { getAnnouncementDetailPath, getPublicUispNoticeUrl } from "@/lib/announcement-path";
import { localizePath } from "@/lib/i18n";
import { AnnouncementAiSummary } from "./AnnouncementAiSummary";
import { useContentTranslation } from "./ContentTranslation";
import { announcementTranslationFields } from "@/lib/content-translation";
import { trackCampusAnalytics } from "@/lib/campus-analytics";

interface AnnouncementCardProps {
  announcement: Announcement;
  aiSummaryMode?: "action" | "preview";
  href?: string;
  clickable?: boolean;
  external?: boolean;
}

function AnnouncementCardComponent({
  announcement,
  aiSummaryMode = "action",
  href: originalHref,
  clickable = true,
  external = false,
}: AnnouncementCardProps) {
  const dictionary = useDictionary(), locale = useLocale();
  const isUisp = announcement.category === "uisp";
  const uispUrl = isUisp ? getPublicUispNoticeUrl(announcement.id) : undefined;
  const href = isUisp
    ? uispUrl ?? localizePath(getAnnouncementDetailPath(announcement.category, announcement.id), locale)
    : originalHref;
  const opensNewTab = isUisp ? Boolean(uispUrl) : external;
  const translation = useContentTranslation({ kind: "announcement", id: announcement.id, category: announcement.category }, announcementTranslationFields(announcement));
  const overlayLabel = `${translation.text("title", announcement.title)} ${dictionary.labels.notice}`;
  const overlayClassName =
    "absolute inset-0 z-10 rounded-card focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2";
  const content = (
    <Card
      as="article"
      clickable={Boolean(href) && clickable}
      className={href ? "relative" : ""}
    >
      {href &&
        (opensNewTab ? (
          <a
            href={href}
            onClick={() => trackCampusAnalytics("notice_source_open", announcement.category)}
            target="_blank"
            rel="noopener noreferrer"
            className={overlayClassName}
            aria-label={overlayLabel}
          >
            <span className="sr-only">{overlayLabel}</span>
          </a>
        ) : (
          <Link
            href={href}
            prefetch={false}
            className={overlayClassName}
            aria-label={overlayLabel}
          >
            <span className="sr-only">{overlayLabel}</span>
          </Link>
        ))}
      <div
        className={
          href
            ? "pointer-events-none relative z-20 flex flex-col gap-3"
            : "flex flex-col gap-3"
        }
      >
        <div className="flex items-center gap-2 flex-wrap">
          <Badge color={getCategoryColor(announcement.category)} size="sm">
            {getCategoryLabel(announcement.category, dictionary.categories)}
          </Badge>
          {announcement.isPinned && (
            <Badge color="red" size="sm">
              {dictionary.labels.pinned}
            </Badge>
          )}
          {announcement.isImportant && (
            <Badge color="red" size="sm">
              {dictionary.labels.notice}
            </Badge>
          )}
        </div>
        <h3 lang={translation.lang} className="font-semibold text-neutral-900 line-clamp-2">
          {translation.text("title", announcement.title)}
        </h3>
        {announcement.aiSummary?.summary && aiSummaryMode === "preview" && (
          <AnnouncementAiSummary
            aiSummary={announcement.aiSummary}
            variant="preview"
            translation={translation}
          />
        )}
        {announcement.aiSummary?.summary && aiSummaryMode === "action" && (
          <AnnouncementAiSummary aiSummary={announcement.aiSummary} translation={translation} />
        )}
        <div className="flex items-center justify-between text-xs text-neutral-500 pt-2 border-t border-neutral-100">
          <span>{formatDateWithYear(announcement.date)}</span>
          <span lang={announcement.author ? "ko" : undefined} translate={announcement.author ? "no" : undefined}>{announcement.author || dictionary.labels.sahmyookUniversity}</span>
        </div>
      </div>
    </Card>
  );

  return content;
}

export const AnnouncementCard = memo(AnnouncementCardComponent);
