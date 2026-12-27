"use client";

import type { AnnouncementAiSummary as AnnouncementAiSummaryData } from "@/types";
import { hasAnnouncementDetail } from "@/lib/content-translation";
import { useDictionary, useLocale } from "@/app/components/LocaleProvider";
import { Badge } from "./Badge";
import type { useContentTranslation } from "./ContentTranslation";

interface AnnouncementAiSummaryProps {
  aiSummary: AnnouncementAiSummaryData;
  compact?: boolean;
  variant?: "action" | "preview";
  translation?: ReturnType<typeof useContentTranslation>;
  detailTranslation?: ReturnType<typeof useContentTranslation>;
  onExpandedChange?: (expanded: boolean) => void;
}

const importanceBadgeColor = { high: "red", normal: "yellow", low: "gray" } as const;

export function AnnouncementKeywords({ keywords, label, translation }: {
  keywords: readonly string[];
  label: string;
  translation?: ReturnType<typeof useContentTranslation>;
}) {
  if (!keywords.length) return null;
  return (
    <ul className="notice-inline-summary-keywords" aria-label={label}>
      {keywords.map((keyword, index) => (
        <li lang={translation?.lang ?? "ko"} key={keyword + "-" + index}>
          {translation?.text(`aiSummary.keywords.${index}`, keyword) ?? keyword}
        </li>
      ))}
    </ul>
  );
}

export function AnnouncementAiSummary({ aiSummary, compact = false, variant = "action", translation, detailTranslation = translation, onExpandedChange }: AnnouncementAiSummaryProps) {
  const dictionary = useDictionary();
  const locale = useLocale();
  const labels = dictionary.labels.aiSummaryDetails;
  const preview = variant === "preview";
  const detail = (field: "summary" | "deadline" | "requiredAction" | "target") => {
    const original = aiSummary[field].trim();
    if (!hasAnnouncementDetail(field, original)) return null;
    const source = field === "target" || (preview && field === "requiredAction") ? detailTranslation : translation;
    const translated = source?.text(`aiSummary.${field}`, original).trim();
    if (source && translated && hasAnnouncementDetail(field, translated)) {
      return { text: translated, lang: source.lang };
    }
    return { text: original, lang: "ko" };
  };
  const summary = detail("summary");
  const actions = { deadline: detail("deadline"), requiredAction: detail("requiredAction") };
  const target = detail("target");
  const combinedNotice = !preview && !actions.deadline && !actions.requiredAction;
  const actionFields = preview ? ["deadline"] as const : ["deadline", "requiredAction"] as const;
  const empty = { text: labels.empty, lang: locale };

  return (
    <div className={"notice-inline-summary pointer-events-auto" + (compact ? " notice-inline-summary-compact" : "") + (preview ? " notice-inline-summary-preview" : "")} data-notice-inline-summary>
      <div className="notice-inline-summary-header">
        <strong>{dictionary.labels.aiSummary}</strong>
        <Badge color={importanceBadgeColor[aiSummary.importance]} size="sm">
          {dictionary.labels.aiImportance[aiSummary.importance]}
        </Badge>
        {(preview || (actions.deadline && actions.requiredAction)) && (
          <span className="notice-inline-summary-caution">{labels.caution}</span>
        )}
      </div>
      {summary && <p lang={summary.lang} className="notice-inline-summary-text">{summary.text}</p>}
      {combinedNotice && (
        <p className="notice-inline-summary-unconfirmed">{labels.unconfirmedActions}</p>
      )}
      {!combinedNotice && (!preview || actions.deadline) && (
        <dl className="notice-inline-summary-details">
          {actionFields.map(field => {
            const value = actions[field] ?? empty;
            return <div key={field}><dt>{labels.fields[field]}</dt><dd lang={value.lang}>{value.text}</dd></div>;
          })}
        </dl>
      )}
      <details className="notice-inline-summary-more" onToggle={event => onExpandedChange?.(event.currentTarget.open)}>
        <summary className="m3-disclosure-trigger">{preview ? labels.previewMore : labels.more}</summary>
        <div className="notice-inline-summary-extra">
          <dl className="notice-inline-summary-audience">
            {preview && <div><dt>{labels.fields.requiredAction}</dt><dd lang={actions.requiredAction?.lang ?? locale}>{actions.requiredAction?.text ?? labels.empty}</dd></div>}
            <div><dt>{labels.fields.target}</dt><dd lang={target?.lang ?? locale}>{target?.text ?? labels.empty}</dd></div>
          </dl>
          <p className="notice-inline-summary-confidence">{labels.confidence[aiSummary.confidence]}</p>
          <AnnouncementKeywords keywords={aiSummary.keywords} label={labels.fields.keywords} translation={detailTranslation} />
          <p className="notice-inline-summary-source">{dictionary.pages.announcements.sourceNotice}</p>
        </div>
      </details>
    </div>
  );
}
