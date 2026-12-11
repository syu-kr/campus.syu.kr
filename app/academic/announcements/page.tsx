import { headers } from "next/headers";
import { AnnouncementListPage } from "@/app/components/AnnouncementListPage";
import { LOCALE_HEADER_NAME, getDictionary, normalizeLocale } from "@/lib/i18n";
import { getAnnouncementListRouteMetadata, getAnnouncementListRoutePage } from "@/lib/server/announcement-list-page";
import { getAnnouncementListQuery, type AnnouncementListSearchParams } from "@/lib/announcement-list-query";

export async function generateMetadata({
  searchParams = Promise.resolve({}),
}: { searchParams?: Promise<AnnouncementListSearchParams> } = {}) {
  const [params, headerStore] = await Promise.all([searchParams, headers()]);
  return getAnnouncementListRouteMetadata("/academic/announcements", "academic", params, normalizeLocale(headerStore.get(LOCALE_HEADER_NAME)));
}

export default async function AcademicAnnouncementsPage({
  searchParams = Promise.resolve({}),
}: {
  searchParams?: Promise<AnnouncementListSearchParams>;
} = {}) {
  const listQuery = getAnnouncementListQuery(await searchParams);
  const [headerStore, { result: initialPage }] = await Promise.all([
    headers(),
    getAnnouncementListRoutePage("academic", listQuery.query, listQuery.page),
  ]);
  const dictionary = getDictionary(normalizeLocale(headerStore.get(LOCALE_HEADER_NAME)));

  return (
    <AnnouncementListPage
      category="academic"
      initialPage={initialPage}
      initialQuery={listQuery.query}
      title={dictionary.pages.announcements.academicTitle}
      description={dictionary.pages.announcements.academicDescription}
      errorMessage={dictionary.pages.announcements.academicError}
    />
  );
}
