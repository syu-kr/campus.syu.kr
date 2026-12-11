import { getAnnouncementListMetadata, getAnnouncementListQuery, type AnnouncementListSearchParams } from "@/lib/announcement-list-query";
import type { Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { AnnouncementCategory } from "@/types";
import { getAnnouncementPage } from "./announcements";

export const getAnnouncementListRoutePage = cache(async (
  category: AnnouncementCategory | "all",
  query: string,
  page: number,
) => {
  const result = await getAnnouncementPage({ category, query, page });
  if (result.page <= result.totalPages) return { result, unindexable: false };

  // Empty searches still display the existing no-results state.
  const emptySearch = Boolean(query.trim()) && result.total === 0;
  const incomplete = result.sources.some(({ status }) => status === "bundled" || status === "stale");
  if (!emptySearch && !incomplete) notFound();

  const first = emptySearch ? { ...result, page: 1 } : await getAnnouncementPage({ category, query, page: 1 });
  return { result: first, unindexable: true };
});

export async function getAnnouncementListRouteMetadata(
  pathname: string,
  category: AnnouncementCategory | "all",
  params: AnnouncementListSearchParams,
  locale: Locale,
) {
  const { page, query } = getAnnouncementListQuery(params);
  if (page > 1) {
    const { unindexable } = await getAnnouncementListRoutePage(category, query, page);
    if (unindexable) {
      return {
        ...getAnnouncementListMetadata(pathname, { search: query }, locale),
        robots: { index: false, follow: true, googleBot: { index: false, follow: true } },
      };
    }
  }
  return getAnnouncementListMetadata(pathname, params, locale);
}
