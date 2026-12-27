"use client";

import type { ReactNode } from "react";
import { Badge } from "@/app/components/Badge";
import { buttonStyles } from "@/app/components/Button";
import { useDictionary } from "@/app/components/LocaleProvider";
import { useContentTranslation } from "@/app/components/ContentTranslation";
import { getPublicUispNoticeUrl } from "@/lib/announcement-path";
import { trackCampusAnalytics } from "@/lib/campus-analytics";
import { announcementTranslationFields, splitPublicContentText } from "@/lib/content-translation";
import { formatDateWithYear, getCategoryColor, getCategoryLabel } from "@/lib/utils";
import type { Locale } from "@/lib/i18n/routing";
import type { Announcement } from "@/types";
import type { getAnnouncementArticleData } from "./announcement-article-data";

export function AnnouncementDetailArticle({ announcement, locale, sourceContent }: {
  announcement: ReturnType<typeof getAnnouncementArticleData>;
  locale: Locale;
  sourceContent?: ReactNode;
}) {
  const dictionary = useDictionary(), text = dictionary.pages.announcements, aiLabels = dictionary.labels.aiSummaryDetails;
  const parts = splitPublicContentText(announcement.content || "");
  const translation = useContentTranslation({ kind: "announcement", id: announcement.id, category: announcement.category }, { ...announcementTranslationFields(announcement), ...Object.fromEntries(parts.map((part, index) => [`contentParts.${index}`, part])) });
  const title = translation.text("title", announcement.title);
  const uispOriginalUrl = announcement.category === "uisp" ? getPublicUispNoticeUrl(announcement.id) : undefined;
  const detail = (field: "summary" | "target" | "deadline" | "requiredAction") => {
    const value = formatAiDetail(announcement.aiSummary?.[field] ?? "", aiLabels.empty);
    return value === aiLabels.empty ? value : translation.text(`aiSummary.${field}`, value);
  };
  return (
            <article>
              <div className="mb-4 flex flex-wrap items-center gap-2">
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

              <h1 lang={translation.lang} className="mb-4 break-keep wrap-anywhere text-2xl font-bold leading-tight text-neutral-900 md:text-3xl">
                {uispOriginalUrl ? (
                  <a
                    href={uispOriginalUrl}
                    onClick={() => trackCampusAnalytics("notice_source_open", "uisp")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded text-primary-700 underline underline-offset-4 hover:text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
                  >
                    {title}
                  </a>
                ) : title}
              </h1>

              <dl className="mb-6 flex flex-wrap items-center gap-3 border-b border-neutral-200 pb-4 text-sm text-neutral-600">
                <MetaItem label={text.author} value={announcement.author} lang="ko" />
                <MetaItem
                  label={text.date}
                  value={formatDateWithYear(announcement.date)}
                />
                {announcement.views !== undefined && (
                  <MetaItem
                    label={text.views}
                    value={announcement.views.toLocaleString(
                      locale === "ko" ? "ko-KR" : "en-US",
                    )}
                  />
                )}
              </dl>

              {announcement.aiSummary && (
                <section className="mb-6 rounded-[var(--shape-control)] bg-primary-50/70 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-neutral-900">
                      {text.aiInsightTitle}
                    </h2>
                    <Badge
                      color={getAiImportanceColor(
                        announcement.aiSummary.importance,
                      )}
                      size="sm"
                    >
                      {
                        dictionary.labels.aiImportance[
                          announcement.aiSummary.importance
                        ]
                      }
                    </Badge>
                  </div>
                  <p lang={detail("summary") === aiLabels.empty ? locale : translation.lang} className="mt-2 text-sm leading-6 text-neutral-700">
                    {detail("summary")}
                  </p>

                  <dl className="mt-4 divide-y divide-primary-100">
                    <AiDetailItem
                      label={aiLabels.fields.target}
                      empty={aiLabels.empty}
                      locale={locale}
                      lang={translation.lang}
                      value={detail("target")}
                    />
                    <AiDetailItem
                      label={aiLabels.fields.deadline}
                      empty={aiLabels.empty}
                      locale={locale}
                      lang={translation.lang}
                      value={detail("deadline")}
                    />
                    <AiDetailItem
                      label={aiLabels.fields.requiredAction}
                      empty={aiLabels.empty}
                      locale={locale}
                      lang={translation.lang}
                      value={detail("requiredAction")}
                    />
                  </dl>

                  {announcement.aiSummary.keywords.length > 0 && (
                    <div className="mt-4">
                      <h3 className="text-xs font-semibold text-neutral-600">
                        {aiLabels.fields.keywords}
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {announcement.aiSummary.keywords.map((keyword, index) => (
                          <span
                            key={keyword}
                            lang={translation.lang}
                            className="rounded-md bg-white px-2 py-1 text-xs font-medium text-neutral-700"
                          >
                            {translation.text(`aiSummary.keywords.${index}`, keyword)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <p className="mt-4 border-t border-primary-100 pt-3 text-xs leading-5 text-neutral-600">
                    {text.sourceNotice}
                  </p>
                </section>
              )}

              {sourceContent ?? (
                <div lang={announcement.content ? translation.lang : locale} className="whitespace-pre-wrap text-base leading-8 text-neutral-800">
                  {parts.length ? parts.map((part, index) => translation.text(`contentParts.${index}`, part)).join("") : text.detailContentFallback}
                </div>
              )}

              {announcement.category !== "uisp" && announcement.url && (
                <div className="mt-8 border-t border-neutral-200 pt-5">
                  <a
                    href={announcement.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonStyles()}
                  >
                    {text.originalLink}
                  </a>
                </div>
              )}
            </article>
  );
}

function MetaItem({ label, value, lang }: { label: string; value: string; lang?: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <dt>{label}</dt>
      <dd lang={lang} translate={lang ? "no" : undefined} className="font-medium text-neutral-900">{value}</dd>
    </div>
  );
}

function AiDetailItem({ label, value, empty, locale, lang }: { label: string; value: string; empty: string; locale: string; lang: string }) {
  return (
    <div className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm font-semibold leading-6 text-neutral-700">{label}</dt>
      <dd lang={value === empty ? locale : lang} className="min-w-0 text-sm leading-6 text-neutral-800 [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

function formatAiDetail(value: string, fallback: string) {
  const normalized = value.trim();

  if (!normalized || normalized.toLowerCase() === "unknown") {
    return fallback;
  }

  return normalized;
}

function getAiImportanceColor(
  importance: NonNullable<Announcement["aiSummary"]>["importance"],
): "red" | "yellow" | "gray" {
  if (importance === "high") return "red";
  if (importance === "normal") return "yellow";
  return "gray";
}
