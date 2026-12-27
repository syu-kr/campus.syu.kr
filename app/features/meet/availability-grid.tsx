import { useRef, type PointerEvent } from "react";
import { Icon } from "@/app/components/Icon";
import type { MeetParticipant } from "@/types/meet";
import type { Locale } from "@/lib/i18n";

export interface TimeRowProps {
  time: string;
  dates: string[];
  availability: Set<string>;
  participantBySlot: Map<string, MeetParticipant[]>;
  compact?: boolean;
  readOnly?: boolean;
  selectableTitle?: string;
  selectedTitle?: string;
  availableCountSuffix?: string;
  locale?: Locale;
  onPointerDown: (
    event: PointerEvent<HTMLButtonElement>,
    slot: string,
  ) => void;
  onPointerEnter: (slot: string) => void;
  onToggle: (slot: string) => void;
}

export function TimeRow({
  time,
  dates,
  availability,
  participantBySlot,
  compact = false,
  readOnly = false,
  selectableTitle = "Selectable",
  selectedTitle = "Selected",
  availableCountSuffix = "available",
  locale = "ko",
  onPointerDown,
  onPointerEnter,
  onToggle,
}: TimeRowProps) {
  // Touch browsers can emit MouseEvent clicks without a pointerType.
  const touchInteraction = useRef(false);

  return (
    <>
      <div className="sticky left-0 z-10 flex items-center border-b border-r border-neutral-200 bg-white p-2 text-xs font-semibold tabular-nums text-neutral-600">
        {time}
      </div>
      {dates.map((date) => {
        const slot = `${date}T${time}:00+09:00`;
        const selected = availability.has(slot);
        const participants = participantBySlot.get(slot) || [];
        const dateLabel = formatDateLabel(date, locale);
        const stateLabel = selected ? selectedTitle : selectableTitle;
        const participantLabel =
          participants.length > 0
            ? `, ${participants.length}${locale === "ko" ? "" : " "}${availableCountSuffix}`
            : "";

        return (
          <button
            key={slot}
            type="button"
            data-slot={slot}
            disabled={readOnly}
            onPointerDown={(event) => {
              touchInteraction.current = event.pointerType === "touch";
              if (!readOnly) onPointerDown(event, slot);
            }}
            onPointerEnter={(event) => {
              if (!readOnly && event.pointerType !== "touch") onPointerEnter(slot);
            }}
            onClick={(event) => {
              if (!readOnly && (event.detail === 0 || touchInteraction.current)) {
                onToggle(slot);
              }
            }}
            aria-pressed={selected}
            aria-label={`${dateLabel} ${time}, ${stateLabel}${participantLabel}`}
            className={`${compact ? "h-11" : "h-10"} relative flex items-center justify-center border-b border-r border-neutral-200 text-xs transition-colors ${
              selected
                ? "bg-primary-600 text-white"
                : participants.length > 0
                  ? "bg-blue-50 text-blue-900 hover:bg-blue-100"
                  : "bg-white text-neutral-500 hover:bg-neutral-50"
            } ${readOnly ? "cursor-default" : ""}`}
            title={
              participants.length > 0
                ? participants.map((participant) => participant.nickname).join(", ")
                : selectableTitle
            }
          >
            {selected && <Icon name="check-circle" size={16} className="pointer-events-none absolute left-2" />}
            {participants.length > 0 ? participants.length : ""}
          </button>
        );
      })}
    </>
  );
}

export function formatDateTimeLabel(
  value: string | null,
  locale: Locale = "ko",
  fallback?: string,
): string {
  if (!value) {
    return (
      fallback ??
      (locale === "en" ? "No deadline information" : "마감 시간 정보 없음")
    );
  }

  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ko-KR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Seoul",
  }).format(new Date(value));
}

export function formatDateLabel(date: string, locale: Locale = "ko"): string {
  if (!date) return "";

  const parsed = new Date(`${date}T00:00:00+09:00`);
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ko-KR", {
    month: "short",
    day: "numeric",
    weekday: "short",
    timeZone: "Asia/Seoul",
  }).format(parsed);
}
