import type { Announcement } from "../types";
import { getAnnouncementDetailPath } from "./announcement-path";

export function announcementUrlKey(value: string | undefined) {
  const url = value ? URL.parse(value) : null;
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid|msclkid)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.href;
}

// Deterministic: keep the same representative even when feed order changes.
export function getAnnouncementCanonicalAliases(items: readonly Announcement[]): Map<string, string> {
  const representatives = new Map<string, string>();
  const aliases = new Map<string, string>();
  const sorted = items.map(item => ({ item, path: getAnnouncementDetailPath(item.category, item.id) }))
    .sort((a, b) => a.path.localeCompare(b.path, "en-US"));

  for (const { item, path } of sorted) {
    const original = announcementUrlKey(item.url);
    const title = item.title.trim().replace(/\s+/g, " ");
    if (!original || !title) continue;
    const key = JSON.stringify([original, title]);
    const representative = representatives.get(key);
    if (!representative) representatives.set(key, path);
    else if (representative !== path) aliases.set(path, representative);
  }
  return aliases;
}

export function hasAnnouncementSearchContent(item: Announcement): boolean {
  return Boolean(item.content?.trim() || item.aiSummary?.summary?.trim());
}

export function publicAnnouncementRecords(items: readonly Announcement[], category: Announcement["category"]) {
  return items.filter(item => item.category === category && /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/.test(item.id));
}

// Inspected KO/EN pair with identical Korean source content and no English search result.
export function hasAnnouncementEnglishAlternate(path: string): boolean {
  return path !== "/announcements/academic/academic-cfdac08f4cac";
}
