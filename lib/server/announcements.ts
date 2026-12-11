import type { Announcement, AnnouncementCategory, AnnouncementSourceStatus } from "@/types";
import type { DailyCrawlDataFile } from "@/lib/crawl-data-contract";
import {
  attachAnnouncementAiSummaries,
  preloadAnnouncementAiMetadata,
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
    groupedAnnouncements(sourceItems).slice(0, limit).map(({ representative }) => representative),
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
) {
  const { itemsById } = await readAnnouncements(category);
  const announcement = itemsById.get(id);

  if (!announcement) return null;

  const [withAiSummary] = await attachAnnouncementAiSummaries([announcement]);
  return withAiSummary ?? announcement;
}

export async function hasUispAnnouncement(id: string) {
  const { items } = await readAnnouncements("uisp");
  return items.some((item) => item.category === "uisp" && item.id === id);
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
  const items = snapshot.data.map((item) => ({ ...item, category: item.category || category }));
  let itemsById: Map<string, Announcement> | undefined;
  let categorySortedItems: Announcement[] | undefined;

  return {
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
    health: {
      category,
      status: bundled ? "bundled" : sourceHealth?.status ?? "unknown",
      ...(sourceHealth?.lastSuccessAt ? { lastSuccessAt: sourceHealth.lastSuccessAt } : {}),
    },
    latestDate: snapshot.data.reduce(
      (latest, item) => (item.date > latest ? item.date : latest),
      "",
    ),
  };
}

function groupedAnnouncements(sources: AnnouncementSource[]) {
  const previousSources = mergedAnnouncements?.sources;
  if (!previousSources || sources.some((source, index) => source !== previousSources[index])) {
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
    mergedAnnouncements = { sources, groups };
  }
  return mergedAnnouncements!.groups;
}

function matchesQuery(announcement: Announcement, query: string) {
  return announcement.title.toLowerCase().includes(query) ||
    announcement.author.toLowerCase().includes(query) ||
    Boolean(announcement.content?.toLowerCase().includes(query));
}

function announcementUrlKey(value: string | undefined) {
  const url = value ? URL.parse(value) : null;
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid|msclkid)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.href;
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
