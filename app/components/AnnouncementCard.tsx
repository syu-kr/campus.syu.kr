"use client";

import { memo, useState } from "react";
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
import { announcementTranslationFields, type PublicContentFields } from "@/lib/content-translation";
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
  const categoryLabel = getCategoryLabel(announcement.category, dictionary.categories);
  const author = announcement.author || dictionary.labels.sahmyookUniversity;
  const isUisp = announcement.category === "uisp";
  const uispUrl = isUisp ? getPublicUispNoticeUrl(announcement.id) : undefined;
  const href = isUisp
    ? uispUrl ?? localizePath(getAnnouncementDetailPath(announcement.category, announcement.id), locale)
    : originalHref;
  const opensNewTab = isUisp ? Boolean(uispUrl) : external;
  const source = { kind: "announcement" as const, id: announcement.id, category: announcement.category };
  const [expanded, setExpanded] = useState(false);
  const preview = aiSummaryMode === "preview";
  const visible: PublicContentFields = {}, details: PublicContentFields = {};
  for (const [field, value] of Object.entries(announcementTranslationFields(announcement))) {
    if (field === "title" && preview) continue;
    const hidden = field === "aiSummary.target" || field.startsWith("aiSummary.keywords.") ||
      (preview && field === "aiSummary.requiredAction");
    if (hidden) details[field] = value;
    else visible[field] = value;
  }
  // Keep cached home headlines readable even if a new summary exceeds the daily budget.
  const headline = useContentTranslation(source, preview ? { title: announcement.title } : {});
  const summary = useContentTranslation(source, visible);
  const extra = useContentTranslation(source, expanded ? details : {});
  const translation = preview ? headline : summary;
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
            {categoryLabel}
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
        {announcement.aiSummary?.summary && (
          <AnnouncementAiSummary
            aiSummary={announcement.aiSummary}
            variant={aiSummaryMode}
            translation={summary}
            detailTranslation={extra}
            onExpandedChange={setExpanded}
          />
        )}
        <div className="flex items-center justify-between text-xs text-neutral-500 pt-2 border-t border-neutral-100">
          <span>{formatDateWithYear(announcement.date)}</span>
          <span className={author === categoryLabel ? "sr-only" : undefined}>
            <span className="sr-only">{dictionary.pages.announcements.author} </span>
            <span lang={announcement.author ? "ko" : undefined} translate={announcement.author ? "no" : undefined}>{author}</span>
          </span>
        </div>
      </div>
    </Card>
  );

  return content;
}

export const AnnouncementCard = memo(AnnouncementCardComponent);
