import { getKoreaDateTimeParts } from "../korea-time";
import type { CrawlSourceHealth } from "../crawl-data-contract";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface DailyPushSlot {
  koreaDate: string;
  targetDate: string;
  dedupeKey: string;
  scheduledAt: number;
  deadline: number;
}

export function koreaDateKey(value: Date) {
  const { year, month, date } = getKoreaDateTimeParts(value);
  return `${year}-${String(month).padStart(2, "0")}-${String(date).padStart(2, "0")}`;
}

export function dailyPushSlotForDate(koreaDate: string): DailyPushSlot | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(koreaDate)) return undefined;
  const start = new Date(`${koreaDate}T08:00:00+09:00`);
  if (!Number.isFinite(start.getTime()) || koreaDateKey(start) !== koreaDate) return undefined;
  const { dayOfWeek } = getKoreaDateTimeParts(start);
  if (dayOfWeek < 1 || dayOfWeek > 5) return undefined;
  return {
    koreaDate,
    targetDate: koreaDateKey(new Date(start.getTime() - DAY_MS)),
    dedupeKey: `daily-summary:${koreaDate}`,
    scheduledAt: start.getTime(),
    deadline: start.getTime() + 30 * 60_000,
  };
}

export function dailyPushSlotFromScheduleTime(header: string | null) {
  const match = header?.match(/^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/);
  if (!header || !match) return undefined;
  const date = new Date(`${match[1]}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== match[1]) return undefined;
  const millis = Date.parse(header);
  if (!Number.isFinite(millis)) return undefined;
  const slot = dailyPushSlotForDate(koreaDateKey(new Date(millis)));
  return slot && millis >= slot.scheduledAt && millis < slot.scheduledAt + 60_000 ? slot : undefined;
}

export function dailyPushWindow(slot: DailyPushSlot, now: number) {
  if (!Number.isFinite(now) || now < slot.scheduledAt) return "too-early";
  return now < slot.deadline ? "open" : "expired";
}

export function isDailyPushSourceFresh(health: CrawlSourceHealth | undefined, slot: DailyPushSlot, now: number) {
  const earliest = Date.parse(`${slot.targetDate}T20:17:00+09:00`);
  const lastSuccess = Date.parse(health?.lastSuccessAt ?? "");
  return health?.status === "fresh" && lastSuccess >= earliest && lastSuccess <= now;
}
