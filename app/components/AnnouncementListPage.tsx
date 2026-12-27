"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AnnouncementCard } from "@/app/components/AnnouncementCard";
import { Button } from "@/app/components/Button";
import { Container } from "@/app/components/Container";
import { Icon } from "@/app/components/Icon";
import { PaginationControls } from "@/app/components/PaginationControls";
import { SearchBar } from "@/app/components/SearchBar";
import { Skeleton } from "@/app/components/Skeleton";
import { StateCard } from "@/app/components/StateCard";
import { useDictionary } from "@/app/components/LocaleProvider";
import { fetchAnnouncementPage, type AnnouncementPageResponse } from "@/lib/api";
import { useListSearchNavigation } from "@/lib/use-list-search-navigation";
import { getAnnouncementListQuery } from "@/lib/announcement-list-query";
import type { Announcement, AnnouncementCategory } from "@/types";

const ITEMS_PER_PAGE = 10;
const ONE_MINUTE = 60 * 1000;
const FIVE_MINUTES = 5 * ONE_MINUTE;

interface AnnouncementListPageProps {
  category: AnnouncementCategory | "all";
  title: string;
  description?: string;
  errorMessage: string;
  initialPage?: AnnouncementPageResponse;
  initialQuery?: string;
}

export function AnnouncementListPage({
  category,
  title,
  description,
  errorMessage,
  initialPage,
  initialQuery = "",
}: AnnouncementListPageProps) {
  const dictionary = useDictionary();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isNavigating, startNavigation] = useTransition();
  const { query: urlQuery, page: urlPage } = getAnnouncementListQuery({
    search: searchParams.get("search") ?? undefined,
    page: searchParams.get("page") ?? undefined,
  });
  const [inputQuery, setInputQuery] = useState(urlQuery);
  const [searchQuery, setSearchQuery] = useState(urlQuery);
  const [currentPage, setCurrentPage] = useState(urlPage);
  const pendingPage = useRef<number | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [pageLoadingHeight, setPageLoadingHeight] = useState(0);
  const [pinnedExpanded, setPinnedExpanded] = useState(false);
  const pinnedNoticesId = useId();

  const pageHref = (page: number, query = inputQuery) => {
    const params = new URLSearchParams(searchParams.toString());
    if (query.trim()) params.set("search", query);
    else params.delete("search");
    if (page > 1) params.set("page", String(page));
    else params.delete("page");
    return `${pathname}${params.size ? `?${params}` : ""}`;
  };
  const commitSearch = (query: string) => {
    setSearchQuery(query);
    startNavigation(() => router.replace(`${pageHref(1, query)}${window.location.hash}`, { scroll: false }));
  };
  const { pending, cancel, schedule, onCompositionStartCapture, onCompositionEndCapture } =
    useListSearchNavigation(commitSearch);
  // Returning to an edit interrupted by a link can restore a history entry
  // whose URL is newer than its server snapshot (including robots metadata).
  const restoreEdit = !!initialPage && (initialQuery !== urlQuery || initialPage.page !== urlPage) &&
    typeof window !== "undefined" && window.history.state?.pendingNoticeSearch === true;

  useEffect(() => {
    // The old list can stay mounted while a slow App Router link is loading.
    // Its delayed replace must not supersede the user's newer navigation.
    const cancelOnLeave = (event: MouseEvent) => {
      if (!pending.current || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      if (link.origin === window.location.origin && link.pathname !== window.location.pathname) {
        cancel();
      }
    };
    document.addEventListener("click", cancelOnLeave, true);
    return () => document.removeEventListener("click", cancelOnLeave, true);
  }, [cancel, pending]);

  useEffect(() => {
    if (isNavigating || pending.current) return;
    setInputQuery(urlQuery);
    setSearchQuery(urlQuery);
    setCurrentPage(urlPage);
    if (restoreEdit) {
      const { pathname, search, hash } = window.location;
      window.history.replaceState(null, "");
      startNavigation(() => router.replace(`${pathname}${search}${hash}`, { scroll: false }));
    }
  }, [urlQuery, urlPage, isNavigating, pending, restoreEdit, router]);

  const changePage = (page: number) => {
    cancel();
    pendingPage.current = page;
    setPageLoadingHeight(resultsRef.current?.getBoundingClientRect().height ?? 0);
    setCurrentPage(page);
    startNavigation(() => router.push(`${pageHref(page)}${window.location.hash}`, { scroll: false }));
  };
  const editSearch = (query: string) => {
    if (query === inputQuery) return;
    pendingPage.current = null;
    setPageLoadingHeight(0);
    setInputQuery(query);
    setCurrentPage(1);
    // Keep the address copyable during typing. Only the final query needs an
    // RSC navigation for both the matching list and its search metadata.
    schedule(query);
    window.history.replaceState({ pendingNoticeSearch: true }, "", `${pageHref(1, query)}${window.location.hash}`);
  };
  const submitSearch = (query: string) => {
    cancel();
    pendingPage.current = null;
    setPageLoadingHeight(0);
    setInputQuery(query);
    setCurrentPage(1);
    commitSearch(query);
  };

  // The RSC navigation returns the requested data and metadata together. Use that
  // exact snapshot; callers without server data retain the existing API fallback.
  const hasServerPage = initialPage?.page === currentPage && initialQuery === searchQuery && inputQuery === searchQuery;
  const isUrlCurrent = urlPage === currentPage && urlQuery === searchQuery;

  const { data: browserData, isLoading: browserLoading, isError: browserError, isPlaceholderData: browserPlaceholder = false } = useQuery({
    queryKey: ["announcement-page", category, searchQuery, currentPage],
    queryFn: ({ signal }) =>
      fetchAnnouncementPage({
        category,
        query: searchQuery,
        page: currentPage,
        limit: ITEMS_PER_PAGE,
        signal,
      }),
    initialData: hasServerPage ? initialPage : undefined,
    placeholderData: (previous, previousQuery) => inputQuery === searchQuery &&
      previousQuery?.queryKey[0] === "announcement-page" &&
      previousQuery.queryKey[1] === category && previousQuery.queryKey[2] === searchQuery &&
      previousQuery.queryKey[3] !== currentPage ? previous : undefined,
    enabled: !hasServerPage && !restoreEdit && !isNavigating && isUrlCurrent && inputQuery === searchQuery,
    staleTime: searchQuery ? 0 : ONE_MINUTE,
    gcTime: FIVE_MINUTES,
  });

  const data = hasServerPage ? initialPage : browserData;
  const isLoading = !hasServerPage && browserLoading;
  const isError = !hasServerPage && browserError;
  const announcements = data?.items || [];
  const pinnedNotices = category === "uisp" && !searchQuery.trim()
    ? announcements.filter((announcement) => announcement.isPinned)
    : [];
  const otherNotices = pinnedNotices.length
    ? announcements.filter((announcement) => !announcement.isPinned)
    : announcements;
  const total = data?.total || 0;
  const totalPages = data?.totalPages || 1;
  const showingPreviousPage = !hasServerPage && browserPlaceholder && inputQuery === searchQuery;
  const showLoading = isLoading || showingPreviousPage || isNavigating || !isUrlCurrent || inputQuery !== searchQuery;
  const keepingPageHeight = pageLoadingHeight > 0 && inputQuery === searchQuery && !isError &&
    (showingPreviousPage || isNavigating);

  // Only a pagination action moves focus. Let history navigation restore its scroll.
  useEffect(() => {
    if (showLoading || pendingPage.current === null) return;
    const requested = pendingPage.current;
    pendingPage.current = null;
    if (requested !== currentPage) return;
    const target = summaryRef.current ?? resultsRef.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }, [currentPage, showLoading]);

  return (
    <Container
      className="py-6 sm:py-8"
      onCompositionStartCapture={onCompositionStartCapture}
      onCompositionEndCapture={onCompositionEndCapture}
    >
      <div className={description ? "mb-8" : "mb-4"}>
        <h1 className="text-2xl font-bold text-neutral-900 sm:text-3xl max-md:break-keep max-md:text-balance">
          {title}
        </h1>
        {description && <p className="mt-2 text-neutral-600">{description}</p>}
      </div>

      <SearchBar
        label={dictionary.search.noticesLabel}
        className="mb-6"
        defaultValue={inputQuery}
        placeholder={dictionary.pages.announcements.listSearchPlaceholder}
        onQueryChange={editSearch}
        onSearch={submitSearch}
        onClear={() => submitSearch("")}
      />

      {(!showLoading || keepingPageHeight) && !isError && (
        <div ref={summaryRef} tabIndex={-1} className="mb-4 scroll-mt-24 text-sm text-neutral-600 md:scroll-mt-40">
          {localeAwareResultCount(total, dictionary.pages.announcements.foundItems)}
          {searchQuery &&
            ` (${dictionary.pages.announcements.searchQuery}: "${searchQuery}")`}
        </div>
      )}

      <div className="notice-workspace-layout">
      <div ref={resultsRef} tabIndex={-1} className="notice-workspace-list mb-6 scroll-mt-24 space-y-3 md:scroll-mt-40"
        style={keepingPageHeight ? { minHeight: pageLoadingHeight } : undefined}>
        {showLoading && <Skeleton count={5} />}
        {!showLoading && (isError || announcements.length === 0) && (
          <StateCard
            type={isError ? "error" : "info"}
            message={
              isError ? errorMessage : searchQuery.trim()
                ? dictionary.pages.announcements.empty
                : dictionary.pages.announcements.noNotices
            }
          />
        )}
        {!showLoading && pinnedNotices.length > 0 && (
          <>
            <Button
              variant="secondary"
              className="w-full justify-between md:hidden"
              aria-expanded={pinnedExpanded}
              aria-controls={pinnedNoticesId}
              onClick={() => setPinnedExpanded((expanded) => !expanded)}
            >
              {dictionary.pages.announcements.uispPinnedNotices} ({pinnedNotices.length})
              <Icon name="chevron-down" size={20} className={pinnedExpanded ? "rotate-180" : undefined} />
            </Button>
            <div id={pinnedNoticesId} className={pinnedExpanded ? "contents" : "hidden md:contents"}>
              {pinnedNotices.map(renderAnnouncement)}
            </div>
          </>
        )}
        {!showLoading && otherNotices.map(renderAnnouncement)}
      </div>
      </div>

      {(!showLoading || keepingPageHeight) && !isError && (
        <PaginationControls
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={changePage}
          getPageHref={pageHref}
        />
      )}
    </Container>
  );
}

function renderAnnouncement(announcement: Announcement) {
  return (
    <div key={announcement.id} className="mb-2">
      <AnnouncementCard announcement={announcement} href={announcement.url} external={Boolean(announcement.url)} />
    </div>
  );
}

function localeAwareResultCount(total: number, label: string) {
  return label.startsWith("개") ? `${total}${label}` : `${total} ${label}`;
}
