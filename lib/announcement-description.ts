import type { Announcement } from "@/types";

export function getAnnouncementDescription(announcement: Announcement): string {
  const summary = announcement.aiSummary?.summary.trim();
  const excerpt = announcement.content?.replace(/\s+/g, " ").trim();
  const description = summary || excerpt || [announcement.title.trim(), announcement.date.trim(), announcement.author?.trim()].filter(Boolean).join(" · ");
  return Array.from(description).slice(0, 180).join("");
}
