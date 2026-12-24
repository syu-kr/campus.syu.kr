import type { DailyCrawlDataFile } from "../crawl-data-contract";
import type { AnnouncementStats } from "./daily-push-copy";

export const DAILY_PUSH_SOURCES = {
  academic: "announcements-academic.json",
  scholarship: "announcements-scholarship.json",
} as const satisfies Record<string, DailyCrawlDataFile>;

export interface DailyPushAnnouncement {
  title: string;
  date: string;
}

function normalizeDate(value: string) {
  const match = value.match(/^(\d{4})\.(\d{1,2})\.(\d{1,2})$/);
  if (!match) return "";
  const [, year, month, day] = match;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

export function getDailyPushAnnouncementStats(
  announcements: DailyPushAnnouncement[],
  category: string,
  targetDate: string,
): AnnouncementStats {
  const filtered = announcements.filter(announcement => normalizeDate(announcement.date) === targetDate);
  const items = filtered.map(({ title }) => ({
    category,
    title: typeof title === "string" ? title.trim() : "",
    date: targetDate,
  })).filter(item => item.title);
  return { category, count: filtered.length, titles: items.slice(0, 3).map(item => item.title), items: items.slice(0, 8) };
}
