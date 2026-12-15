"use client";

import type { AnnouncementAiSummary as AnnouncementAiSummaryData } from "@/types";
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

export function AnnouncementAiSummary({ aiSummary, compact = false, variant = "action", translation, detailTranslation = translation, onExpandedChange }: AnnouncementAiSummaryProps) {
  const dictionary = useDictionary();
  const locale = useLocale();
  const labels = dictionary.labels.aiSummaryDetails;
  const preview = variant === "preview";
  const hasDeadline = Boolean(aiSummary.deadline.trim()) && aiSummary.deadline.trim().toLowerCase() !== "unknown";
  const actionFields = preview ? (hasDeadline ? ["deadline"] as const : []) : ["deadline", "requiredAction"] as const;
  const detail = (field: "summary" | "deadline" | "requiredAction" | "target") => {
    const original = formatAiDetail(aiSummary[field], labels.empty);
    const source = field === "target" || (preview && field === "requiredAction") ? detailTranslation : translation;
    return original === labels.empty ? original : source?.text(`aiSummary.${field}`, original) ?? original;
  };
  const detailLang = (value: string, source = translation) => value === labels.empty ? locale : source?.lang ?? "ko";

  return (
    <div className={"notice-inline-summary pointer-events-auto" + (compact ? " notice-inline-summary-compact" : "") + (preview ? " notice-inline-summary-preview" : "")} data-notice-inline-summary>
      <div className="notice-inline-summary-header">
        <strong>{dictionary.labels.aiSummary}</strong>
        <Badge color={importanceBadgeColor[aiSummary.importance]} size="sm">
          {dictionary.labels.aiImportance[aiSummary.importance]}
        </Badge>
        <span className="notice-inline-summary-caution">{labels.caution}</span>
      </div>
      <p lang={detailLang(detail("summary"))} className="notice-inline-summary-text">{detail("summary")}</p>
      {actionFields.length > 0 && <dl className="notice-inline-summary-details">
        {actionFields.map((field) => (
          <div key={field}>
            <dt>{labels.fields[field]}</dt>
            <dd lang={detailLang(detail(field))}>{detail(field)}</dd>
          </div>
        ))}
      </dl>}
      <details className="notice-inline-summary-more" onToggle={event => onExpandedChange?.(event.currentTarget.open)}>
        <summary className="m3-disclosure-trigger">{preview ? labels.previewMore : labels.more}</summary>
        <div className="notice-inline-summary-extra">
          <dl className="notice-inline-summary-audience">
            {preview && <div><dt>{labels.fields.requiredAction}</dt><dd lang={detailLang(detail("requiredAction"), detailTranslation)}>{detail("requiredAction")}</dd></div>}
            <div><dt>{labels.fields.target}</dt><dd lang={detailLang(detail("target"), detailTranslation)}>{detail("target")}</dd></div>
          </dl>
          <p className="notice-inline-summary-confidence">{labels.confidence[aiSummary.confidence]}</p>
          {aiSummary.keywords.length > 0 && (
            <ul className="notice-inline-summary-keywords" aria-label={labels.fields.keywords}>
              {aiSummary.keywords.map((keyword, index) => <li lang={detailTranslation?.lang ?? "ko"} key={keyword + "-" + index}>{detailTranslation?.text(`aiSummary.keywords.${index}`, keyword) ?? keyword}</li>)}
            </ul>
          )}
          <p className="notice-inline-summary-source">{dictionary.pages.announcements.sourceNotice}</p>
        </div>
      </details>
    </div>
  );
}

function formatAiDetail(value: string, fallback: string) {
  const normalized = value.trim();
  return !normalized || normalized.toLowerCase() === "unknown" ? fallback : normalized;
}
