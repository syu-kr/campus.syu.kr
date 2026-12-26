import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";

import { AnnouncementSourceUnavailable } from "@/lib/server/announcement-unavailable";
import { Card } from "@/app/components/Card";
import { Container } from "@/app/components/Container";
import { AnnouncementDetailSkeleton } from "@/app/components/PageLoadingSkeletons";
import { StructuredDataScript } from "@/app/components/StructuredDataScript";
import { AnnouncementDetailArticle } from "../../AnnouncementDetailArticle";
import { getAnnouncementArticleData } from "../../announcement-article-data";
import { UispOriginal } from "../../UispOriginal";
import { getAnnouncementById, getAnnouncementCanonicalPath } from "@/lib/server/announcements";
import {
  LOCALE_HEADER_NAME,
  createLocalizedAlternates,
  getDictionary,
  localizePath,
  normalizeLocale,
} from "@/lib/i18n";
import { createArticleSchema } from "@/lib/structured-data";
import { createPageMetadata } from "@/lib/page-metadata";
import { getAnnouncementDetailPath, getPublicUispNoticeUrl } from "@/lib/announcement-path";
import { getAnnouncementDescription } from "@/lib/announcement-description";
import { hasAnnouncementEnglishAlternate } from "@/lib/announcement-search";
import type { Announcement, AnnouncementCategory } from "@/types";

interface AnnouncementDetailPageProps {
  params: Promise<{
    category: string;
    id: string;
  }>;
}

export const runtime = "nodejs";

const CSP_NONCE_HEADER_NAME = "x-csp-nonce";
const SITE_ORIGIN = "https://campus.syu.kr";
const VALID_CATEGORIES: AnnouncementCategory[] = [
  "academic",
  "campus",
  "scholarship",
  "sw",
  "uisp",
];

async function getRequestContext() {
  const headerStore = await headers();

  return {
    locale: normalizeLocale(headerStore.get(LOCALE_HEADER_NAME)),
    nonce: headerStore.get(CSP_NONCE_HEADER_NAME) || undefined,
  };
}

const findAnnouncement = cache(async (category: string, id: string) => {
  const normalized = normalizeAnnouncementCategory(category);
  if (!normalized) return null;
  try {
    return await getAnnouncementById(normalized, id, true);
  } catch (error) {
    if (error instanceof AnnouncementSourceUnavailable) return undefined;
    throw error;
  }
});
const getDetailCanonicalPath = cache(getAnnouncementCanonicalPath);
const getDetailDescription = cache(getAnnouncementDescription);

export async function generateMetadata({
  params,
}: AnnouncementDetailPageProps): Promise<Metadata> {
  const { category, id } = await params;
  const locale = (await getRequestContext()).locale;
  const text = getDictionary(locale).pages.announcements;
  const announcement = await findAnnouncement(category, id);

  if (!announcement) {
    return {
      title: text.detailFallbackTitle,
      description: text.detailFallbackDescription,
      alternates: null,
      robots: { index: false, follow: true, googleBot: { index: false, follow: true } },
    };
  }

  const description = getDetailDescription(announcement);
  const detailPath = getAnnouncementDetailPath(announcement.category, announcement.id);

  const canonicalPath = await getDetailCanonicalPath(announcement);
  return {
    ...createPageMetadata({
      title: `${announcement.title} | SYU CAMPUS`,
      description,
      pathname: detailPath,
      locale,
      contentLocale: "ko",
      type: "article",
    }),
    alternates: hasAnnouncementEnglishAlternate(canonicalPath)
      ? createLocalizedAlternates(canonicalPath, locale)
      : { canonical: canonicalPath },
  };
}

export default async function AnnouncementDetailPage({ params }: AnnouncementDetailPageProps) {
  const { category, id } = await params;
  const announcement = await findAnnouncement(category, id);
  if (announcement === null) notFound();
  if (announcement === undefined) {
    const { locale } = await getRequestContext();
    const dictionary = getDictionary(locale);
    const text = dictionary.pages.announcements;
    const retryPath = localizePath(getAnnouncementDetailPath(normalizeAnnouncementCategory(category)!, id), locale);
    return (
      <Container className="py-8">
        <h1 className="mb-4 text-2xl font-bold">{text.detailFallbackTitle}</h1>
        <p role="status">{text.detailUnavailable}</p>
        <div className="mt-4 flex flex-wrap gap-4">
          <a className="underline" href={retryPath}>{dictionary.home.dashboard.retry}</a>
          <Link className="underline" href={localizePath("/announcements", locale)}>{text.backToList}</Link>
        </div>
      </Container>
    );
  }

  return (
    <Suspense fallback={<AnnouncementDetailSkeleton />}>
      <AnnouncementDetailContent announcement={announcement} />
    </Suspense>
  );
}

async function AnnouncementDetailContent({ announcement }: { announcement: Announcement }) {
  const { locale, nonce } = await getRequestContext();
  const isUisp = announcement.category === "uisp";

  const dictionary = getDictionary(locale);
  const text = dictionary.pages.announcements;
  const canonicalPath = await getDetailCanonicalPath(announcement);
  const detailUrl = `${SITE_ORIGIN}${localizePath(canonicalPath, hasAnnouncementEnglishAlternate(canonicalPath) ? locale : "ko")}`;
  const articleDescription = getDetailDescription(announcement);
  const uispOriginal = isUisp
    ? (
      <Suspense fallback={<p role="status" className="text-neutral-700">{dictionary.errorBoundary.loading}</p>}>
        <UispOriginal id={announcement.id} locale={locale} />
      </Suspense>
    )
    : undefined;

  return (
    <>
      <StructuredDataScript
        id="announcement-article-schema"
        nonce={nonce}
        data={createArticleSchema({
          authorName:
            announcement.author || dictionary.labels.sahmyookUniversity,
          datePublished: toIsoDate(announcement.date),
          description: articleDescription,
          headline: announcement.title,
          inLanguage: "ko-KR",
          keywords: announcement.aiSummary?.keywords,
          sourceUrl: isUisp ? getPublicUispNoticeUrl(announcement.id) : announcement.url,
          url: detailUrl,
        })}
      />
      <Container>
        <div className="py-6 md:py-8">
          <Card className="mb-6 md:mb-8" hover={false}>
            <AnnouncementDetailArticle announcement={getAnnouncementArticleData(announcement)} locale={locale} sourceContent={uispOriginal} />
          </Card>
          <Link
            href={localizePath(isUisp ? "/academic/uisp-notices" : "/announcements", locale)}
            prefetch={false}
            className="mb-6 inline-flex items-center gap-2 font-medium text-primary-600 transition-colors hover:text-primary-700"
          >
            <span aria-hidden="true">←</span>
            {text.backToList}
          </Link>
        </div>
      </Container>
    </>
  );
}

function normalizeAnnouncementCategory(
  value: string,
): AnnouncementCategory | null {
  return VALID_CATEGORIES.includes(value as AnnouncementCategory)
    ? (value as AnnouncementCategory)
    : null;
}

function toIsoDate(value: string) {
  const normalized = value.replace(/\./g, "-");
  const parsed = new Date(normalized);

  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}
