import { AnnouncementSourceUnavailable } from "./announcement-unavailable";
import { announcementUrlKey, getAnnouncementCanonicalAliases, hasAnnouncementSearchContent, publicAnnouncementRecords } from "@/lib/announcement-search";
import { getAnnouncementDetailPath } from "@/lib/announcement-path";
import type { Announcement, AnnouncementAiSummary, AnnouncementCategory, AnnouncementSourceStatus } from "@/types";
import type { DailyCrawlDataFile } from "@/lib/crawl-data-contract";
import {
  attachAnnouncementAiSummaries,
  preloadAnnouncementAiMetadata,
  getMatchingAnnouncementAiSummary,
} from "./announcement-ai";
import { readDailyCrawlDataSnapshot } from "./crawl-data";
import { readFirebasePublicData, type ActivePublicData } from "./public-data-storage";

export interface AnnouncementQuery {
  category?: AnnouncementCategory | "all";
  query?: string;
  page?: number;
  limit?: number;
}

export interface AnnouncementPage {
  items: Announcement[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  fallbackSources: { category: AnnouncementCategory; latestDate: string }[];
  sources: AnnouncementSourceStatus[];
}

interface AnnouncementSource {
  items: Announcement[];
  itemsById: ReadonlyMap<string, Announcement>;
  categorySortedItems: Announcement[];
  health: AnnouncementSourceStatus;
  latestDate: string;
}

type AnnouncementGroup = { representative: Announcement; aliases: Announcement[] };

const SOURCE_BY_CATEGORY: Record<
  AnnouncementCategory,
  DailyCrawlDataFile
> = {
  academic: "announcements-academic.json",
  campus: "announcements-campus-life.json",
  scholarship: "announcements-scholarship.json",
  sw: "announcements-sw.json",
  uisp: "announcements-uisp.json",
};

const CATEGORY_ORDER: AnnouncementCategory[] = [
  "academic",
  "campus",
  "scholarship",
  "sw",
  "uisp",
];
const ANNOUNCEMENT_CACHE_TTL_MS = 60 * 1000;
const announcementDates = new WeakMap<Announcement, number>();
// Keep at most one normalized snapshot per category. The storage clients return
// the same immutable array while its published file is unchanged.
const normalizedSources = new Map<AnnouncementCategory, { data: Announcement[]; source: AnnouncementSource }>();
let mergedAnnouncements: { sources: AnnouncementSource[]; groups: AnnouncementGroup[] } | undefined;
const announcementCache = new Map<
  AnnouncementCategory,
  {
    expiresAt: number;
    promise: Promise<AnnouncementSource>;
  }
>();

export async function getAnnouncementPage({
  category = "all",
  query = "",
  page = 1,
  limit = 10,
}: AnnouncementQuery): Promise<AnnouncementPage> {
  const normalizedPage = Math.max(1, Math.floor(page));
  const normalizedLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const normalizedQuery = query.trim().toLowerCase();
  const categories =
    category === "all" || !category ? CATEGORY_ORDER : [category];

  const sourceItems = await Promise.all(
    categories.map((sourceCategory) => readAnnouncements(sourceCategory)),
  );

  const ordered = category === "all" ? groupedAnnouncements(sourceItems) : sourceItems[0].categorySortedItems;
  const filtered = normalizedQuery
    ? ordered.filter((item) => "representative" in item
      ? matchesQuery(item.representative, normalizedQuery) || item.aliases.some((alias) => matchesQuery(alias, normalizedQuery))
      : matchesQuery(item, normalizedQuery))
    : ordered;

  const start = (normalizedPage - 1) * normalizedLimit;
  const items = await attachAnnouncementAiSummaries(
    filtered.slice(start, start + normalizedLimit).map((item) => "representative" in item ? item.representative : item),
  );

  return {
    items,
    total: filtered.length,
    page: normalizedPage,
    limit: normalizedLimit,
    totalPages: Math.max(1, Math.ceil(filtered.length / normalizedLimit)),
    fallbackSources: sourceItems.flatMap(({ health, latestDate }) =>
      health.status === "bundled"
        ? [{ category: health.category, latestDate }]
        : [],
    ),
    sources: sourceItems.map(({ health }) => health),
  };
}

export async function getAnnouncementSummary(limit = 12, active?: ActivePublicData) {
  return (await getAnnouncementSummaryWithSources(limit, active)).items;
}

export async function getAnnouncementSummaryWithSources(limit = 12, active?: ActivePublicData) {
  const sourceItems = await Promise.all(
    CATEGORY_ORDER.map(async (sourceCategory) => {
      const source = active ? await readAnnouncementsFromSource(sourceCategory, active) : await readAnnouncements(sourceCategory);
      if (limit >= 1 && source.items.length > 0) {
        if (active) preloadAnnouncementAiMetadata(active);
        else preloadAnnouncementAiMetadata();
      }
      return source;
    }),
  );

  const items = await attachAnnouncementAiSummaries(
    groupedAnnouncements(sourceItems, !active).slice(0, limit).map(({ representative }) => representative),
    active,
  );

  return {
    items: items.map((item) => ({
      ...item,
      content: item.content ? item.content.slice(0, 240) : "",
    })),
    sources: sourceItems.map(({ health }) => health),
  };
}

export async function getAnnouncementById(
  category: AnnouncementCategory,
  id: string,
  requireReliableSource = false,
) {
  const { itemsById, health } = await readAnnouncements(category);
  const announcement = itemsById.get(id);

  if (!announcement) {
    if (requireReliableSource && (health.status === "bundled" || health.status === "stale")) {
      throw new AnnouncementSourceUnavailable("Cannot verify that announcement is missing from an incomplete source");
    }
    return null;
  }

  const [withAiSummary] = await attachAnnouncementAiSummaries([announcement]);
  return withAiSummary ?? announcement;
}

export async function hasUispAnnouncement(id: string) {
  const { items } = await readAnnouncements("uisp");
  return items.some((item) => item.category === "uisp" && item.id === id);
}

let searchCatalog: { sources: AnnouncementSource[]; records: Announcement[]; aliases: Map<string, string> } | undefined;

async function getAnnouncementSearchCatalog() {
  const sources = await Promise.all(CATEGORY_ORDER.map(readAnnouncements));
  const previous = searchCatalog;
  if (previous && sources.every((source, index) => source === previous.sources[index])) return previous;
  const records = sources.flatMap(({ items }, i) => publicAnnouncementRecords(items, CATEGORY_ORDER[i]));
  searchCatalog = { sources, records, aliases: getAnnouncementCanonicalAliases(records) };
  return searchCatalog;
}

export async function getAnnouncementCanonicalPath(announcement: Announcement) {
  const path = getAnnouncementDetailPath(announcement.category, announcement.id);
  if (!announcementUrlKey(announcement.url)) return path;
  return (await getAnnouncementSearchCatalog()).aliases.get(path) ?? path;
}

export async function getSearchableAnnouncementSitemapItems(): Promise<Pick<Announcement, "category" | "id">[]> {
  const { records, aliases, sources } = await getAnnouncementSearchCatalog();
  if (sources.some(({ health }) => health.status === "bundled")) throw new AnnouncementSourceUnavailable("Incomplete announcement search inventory");
  const { data: metadata, source } = await readDailyCrawlDataSnapshot<{
    version: number;
    items: Record<string, AnnouncementAiSummary>;
  }>("announcement-ai-metadata.json");
  // A missing summary feed is not evidence that an archive entry has no summary.
  if (source === "bundled-fallback" || metadata.version !== 1 || !metadata.items) {
    throw new AnnouncementSourceUnavailable("Announcement search metadata unavailable");
  }
  return records.filter(item => !aliases.has(getAnnouncementDetailPath(item.category, item.id)) &&
    (hasAnnouncementSearchContent(item) || Boolean(getMatchingAnnouncementAiSummary(item, metadata.items)?.summary?.trim())))
    .map(({ category, id }) => ({ category, id }));
}

export async function getAnnouncementSitemapItems(): Promise<
  Pick<Announcement, "category" | "id">[]
> {
  const sources = await Promise.all(CATEGORY_ORDER.map(readAnnouncements));

  return sources.flatMap(({ items }, index) =>
    items
      .filter((item) => item.category === CATEGORY_ORDER[index])
      .map(({ category, id }) => ({ category, id })),
  );
}

async function readAnnouncements(
  category: AnnouncementCategory,
): Promise<AnnouncementSource> {
  const now = Date.now();
  const cached = announcementCache.get(category);

  if (cached && cached.expiresAt > now) {
    return cached.promise;
  }

  const promise = readAnnouncementsFromSource(category).catch((error) => {
    announcementCache.delete(category);
    throw error;
  });
  announcementCache.set(category, {
    expiresAt: now + ANNOUNCEMENT_CACHE_TTL_MS,
    promise,
  });

  return promise;
}

async function readAnnouncementsFromSource(
  category: AnnouncementCategory,
  active?: ActivePublicData,
): Promise<AnnouncementSource> {
  const fileName = SOURCE_BY_CATEGORY[category];
  const snapshot = active?.manifest.files[fileName]
    ? {
        data: (await readFirebasePublicData<Announcement[]>(fileName, active)).data,
        source: "firebase-storage" as const,
        sourceHealth: active.manifest.sourceHealth?.[fileName],
      }
    : await readDailyCrawlDataSnapshot<Announcement[]>(fileName);
  const bundled = snapshot.source === "bundled-fallback";
  const sourceHealth = bundled ? undefined : snapshot.sourceHealth;
  const health: AnnouncementSourceStatus = {
    category,
    status: bundled ? "bundled" : sourceHealth?.status ?? "unknown",
    ...(sourceHealth?.lastSuccessAt ? { lastSuccessAt: sourceHealth.lastSuccessAt } : {}),
  };
  // Always re-read the snapshot after the TTL. Reuse derived indexes only
  // after checking health, and keep pinned home reads out of this cache.
  const previous = !active && normalizedSources.get(category);
  if (previous && previous.data === snapshot.data &&
      previous.source.health.status === health.status &&
      previous.source.health.lastSuccessAt === health.lastSuccessAt) {
    return previous.source;
  }
  const items = snapshot.data.map((item) => ({ ...item, category: item.category || category }));
  let itemsById: Map<string, Announcement> | undefined;
  let categorySortedItems: Announcement[] | undefined;

  const source: AnnouncementSource = {
    items,
    get itemsById() {
      if (!itemsById) {
        itemsById = new Map();
        for (const item of items) {
          if (!itemsById.has(item.id)) itemsById.set(item.id, item);
        }
      }
      return itemsById;
    },
    get categorySortedItems() {
      return categorySortedItems ??= [...items].sort(sortAnnouncements);
    },
    health,
    latestDate: snapshot.data.reduce(
      (latest, item) => (item.date > latest ? item.date : latest),
      "",
    ),
  };
  if (!active) normalizedSources.set(category, { data: snapshot.data, source });
  return source;
}

function groupedAnnouncements(sources: AnnouncementSource[], cache = true) {
  const previous = cache && mergedAnnouncements;
  if (previous && sources.every((source, index) => source === previous.sources[index])) return previous.groups;

  const groups: AnnouncementGroup[] = [];
  const byUrl = new Map<string, AnnouncementGroup>();
  const ordered = sources.flatMap((source) => source.items).sort(sortAnnouncementsByDate);
  for (const announcement of ordered) {
    const key = announcementUrlKey(announcement.url);
    const existing = key ? byUrl.get(key) : undefined;
    if (existing) {
      existing.aliases.push(announcement);
    } else {
      const group = { representative: announcement, aliases: [] };
      groups.push(group);
      if (key) byUrl.set(key, group);
    }
  }
  if (cache) mergedAnnouncements = { sources, groups };
  return groups;
}

function matchesQuery(announcement: Announcement, query: string) {
  return announcement.title.toLowerCase().includes(query) ||
    announcement.author.toLowerCase().includes(query) ||
    Boolean(announcement.content?.toLowerCase().includes(query));
}

function sortAnnouncements(a: Announcement, b: Announcement) {
  if (a.isPinned && !b.isPinned) return -1;
  if (!a.isPinned && b.isPinned) return 1;
  if (a.isImportant && !b.isImportant) return -1;
  if (!a.isImportant && b.isImportant) return 1;
  return sortAnnouncementsByDate(a, b);
}

function sortAnnouncementsByDate(a: Announcement, b: Announcement) {
  return getAnnouncementDate(b) - getAnnouncementDate(a);
}

function getAnnouncementDate(announcement: Announcement) {
  let date = announcementDates.get(announcement);
  if (date === undefined) {
    date = parseAnnouncementDate(announcement.date);
    announcementDates.set(announcement, date);
  }
  return date;
}

function parseAnnouncementDate(date: string) {
  const normalizedDate = date.replace(/\./g, "-");
  const parsed = new Date(normalizedDate).getTime();

  return Number.isNaN(parsed) ? 0 : parsed;
}
