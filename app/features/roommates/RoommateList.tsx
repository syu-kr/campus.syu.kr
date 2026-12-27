"use client";

import { Suspense, useMemo } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useInfiniteQuery, type InfiniteData } from "@tanstack/react-query";
import { useLocale } from "@/app/components/LocaleProvider";
import { Button } from "@/app/components/Button";
import { localizePath } from "@/lib/i18n";
import { getRoommateText } from "@/lib/i18n/roommates";
import { RoommateError, koreaDate } from "@/lib/roommates";
import type { RoommatePostFilters, RoommatePostList } from "@/types/roommates";
import { ROOMMATE_REFRESH_INTERVAL_MS, RoommateApiError, roommateErrorMessage, roommateRequest } from "./client";
import { HabitSummary, postTitle, secondaryClass } from "./RoommateShared";
import RoommateFilters from "./RoommateFilters";
import { readRoommateFilterUrl, serializeRoommateFilters } from "./roommate-filters";
import { useRoommateClock } from "./use-roommate-clock";

export default function RoommateList() {
  const text = getRoommateText(useLocale());
  return <Suspense fallback={<p role="status">{text.loading}</p>}><RoommateListContent /></Suspense>;
}

function getRateLimitError(error: unknown) {
  return error instanceof RoommateApiError && error.status === 429 && error.code === "RATE_LIMITED" ? error : null;
}

function getRetryTime(error: unknown) {
  return Date.parse(getRateLimitError(error)?.retryAt ?? "");
}

function isAccessError(error: unknown) {
  return error instanceof RoommateApiError && (error.status === 401 || error.status === 403 ||
    error.code === "FEATURE_DISABLED" || error.code === "AUTH_UNAVAILABLE");
}

function RoommateListContent() {
  const locale = useLocale(); const text = getRoommateText(locale);
  const pathname = usePathname(); const search = useSearchParams().toString();
  const urlState = useMemo(() => {
    try { return { ...readRoommateFilterUrl(search), error: null }; }
    catch (error) { return { filters: {}, query: "", cursor: "", error: error instanceof RoommateError ? new RoommateApiError(error.status, error.code, error.field) : error }; }
  }, [search]);
  const query = useInfiniteQuery({
    queryKey: ["roommates", "list", urlState.query, urlState.cursor], initialPageParam: urlState.cursor,
    enabled: !urlState.error,
    queryFn: async ({ client, pageParam, queryKey, signal }) => {
      const params = new URLSearchParams(urlState.query); if (pageParam) params.set("cursor", pageParam);
      try {
        return await roommateRequest<RoommatePostList>(`posts?${params}`, { signal });
      } catch (error) {
        if (!signal.aborted && isAccessError(error)) {
          // Discard prior pages so a failed retry cannot reveal them again.
          client.setQueryData<InfiniteData<RoommatePostList>>(queryKey,
            (cached) => cached?.pages.length ? { pages: [], pageParams: [] } : undefined, { updatedAt: 0 });
        }
        throw error;
      }
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false, gcTime: 0, staleTime: ROOMMATE_REFRESH_INTERVAL_MS,
    refetchOnWindowFocus: ({ state }) => {
      const now = Date.now();
      return now - state.errorUpdatedAt >= ROOMMATE_REFRESH_INTERVAL_MS && !(getRetryTime(state.error) > now);
    },
    refetchOnReconnect: ({ state }) => !(getRetryTime(state.error) > Date.now()),
  });
  const rateLimitError = getRateLimitError(query.error);
  const retryAt = getRetryTime(query.error);
  const now = useRoommateClock(Number.isFinite(retryAt) ? retryAt : undefined);
  const actionsDisabled = query.isFetching || retryAt > Math.max(now, query.errorUpdatedAt);
  const retryable = rateLimitError !== null || query.error instanceof TypeError ||
    (query.error instanceof RoommateApiError && query.error.status >= 500 && !isAccessError(query.error));
  const hasLoadedPages = Boolean(query.data?.pages.length);
  const retainedError = hasLoadedPages && retryable && (query.isFetchNextPageError || query.isRefetchError) ? query.error : null;
  const nextPageError = query.isFetchNextPageError ? retainedError : null;
  const refreshError = query.isRefetchError ? retainedError : null;
  const error = urlState.error ?? (retainedError ? null : query.error);
  const listNotice = error ?? refreshError;
  const posts = error ? [] : [...new Map((query.data?.pages.flatMap((page) => page.items) ?? []).map((post) => [post.id, post])).values()]
    .filter((post) => post.status === "recruiting" && post.recruitUntil >= koreaDate(now));

  function apply(filters: RoommatePostFilters) {
    const params = serializeRoommateFilters(filters);
    // New conditions start from the first page. Next keeps native history and URL hooks in sync.
    window.history.pushState(null, "", `${pathname}${params.size ? `?${params}` : ""}`);
  }

  return <>
    <RoommateFilters key={search} initialFilters={urlState.filters} onApply={apply} />
    {(query.isPending || query.isFetching) && !hasLoadedPages && !error && <div role="status" aria-label={text.loading} className="space-y-3">{[1, 2, 3].map((item) => <div key={item} className="h-28 animate-pulse rounded-xl bg-neutral-100" />)}</div>}
    {listNotice && <div role="alert" className="mb-4 rounded-xl border border-neutral-200 bg-white p-4"><p>{roommateErrorMessage(listNotice, text, locale)}</p>{!urlState.error && <Button variant="secondary" disabled={actionsDisabled} onClick={() => void query.refetch({ cancelRefetch: false })} className="mt-2">{text.retry}</Button>}</div>}
    {hasLoadedPages && !error && posts.length === 0 && <p role="status" className="rounded-xl border border-neutral-200 bg-white p-6 text-neutral-600">{query.hasNextPage ? text.moreCandidates : text.empty}</p>}
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">{posts.map((post) => <article key={post.id} className="relative rounded-xl border border-neutral-200 bg-white p-5">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm"><span className="rounded-md bg-primary-50 px-2 py-1 font-medium text-primary-700">{text.statuses.recruiting}</span><span className="text-neutral-500">{post.nickname}</span></div>
      <h2 className="break-keep text-lg font-semibold">
        <Link
          prefetch={false}
          href={localizePath(`/campus/roommates/${post.id}`, locale)}
          className="text-neutral-900 after:absolute after:inset-0 after:rounded-card hover:text-primary-700 hover:underline focus-visible:outline-none! focus-visible:after:outline focus-visible:after:outline-3 focus-visible:after:outline-offset-3 focus-visible:after:outline-primary-500"
        >
          {postTitle(post, text)}
        </Link>
      </h2>
      <p className="mt-2 text-sm text-neutral-600">{post.stayStart} – {post.stayEnd}</p><p className="mt-1 text-sm text-neutral-500">{text.deadline}: {post.recruitUntil}</p>
      <HabitSummary habits={post.habits} />
    </article>)}</div>
    {query.hasNextPage && !error && <>
      {nextPageError && <p role="alert" className="mt-5 rounded-xl border border-neutral-200 bg-white p-4">{rateLimitError ? roommateErrorMessage(rateLimitError, text, locale) : text.failed}</p>}
      <button type="button" disabled={actionsDisabled || refreshError !== null} onClick={() => void query.fetchNextPage({ cancelRefetch: false })} className={`${secondaryClass} mt-5 w-full`}>
        {query.isFetchingNextPage ? text.loading : nextPageError ? text.retry : text.more}
      </button>
    </>}
    <p className="mt-6 text-sm leading-relaxed text-neutral-500">{text.scopeHint}</p>
  </>;
}
