"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { stripLocalePrefix } from "@/lib/i18n";
import { readSessionValue, removeSessionValue } from "@/lib/browser-storage";
import { SEARCH_RETURN_STORAGE_KEY } from "@/lib/search-return-bootstrap";
import { useDictionary } from "./LocaleProvider";

type ResultContext = { url: string; scrollY: number; result: string; resultId?: string };

export function parseSearchReturn(value: string | null, origin: string): ResultContext | null {
  if (!value) return null;
  try {
    const item = JSON.parse(value) as Partial<ResultContext> | null;
    if (!item || typeof item.url !== "string" || typeof item.result !== "string" ||
        typeof item.scrollY !== "number" || !Number.isFinite(item.scrollY) || item.scrollY < 0 ||
        (item.resultId !== undefined && (typeof item.resultId !== "string" || !item.resultId))) return null;
    const url = new URL(item.url, origin);
    const result = new URL(item.result, origin);
    if (url.origin !== origin || result.origin !== origin || stripLocalePrefix(result.pathname) === "/" ||
        stripLocalePrefix(url.pathname) !== "/" || !url.searchParams.get("search")?.trim()) return null;
    return {
      url: url.pathname + url.search,
      scrollY: item.scrollY,
      result: result.pathname + result.search + result.hash,
      ...(item.resultId ? { resultId: item.resultId } : {}),
    };
  } catch {
    return null;
  }
}

function routeKey(pathname: string, search: string) {
  return search ? `${pathname}?${new URLSearchParams(search)}` : pathname;
}

function savedRouteKey(url: string) {
  const { pathname, search } = new URL(url, location.origin);
  return routeKey(pathname, search);
}

function restoreSearchResult(saved: ResultContext) {
  const main = document.getElementById("main-content");
  if (!main || document.activeElement !== document.body) return;

  const stop = () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    document.removeEventListener("focusin", stop);
    document.removeEventListener("pointerdown", stop);
    document.removeEventListener("keydown", stop);
  };
  const restore = (timedOut = false) => {
    const results = main.querySelector("[data-search-return-results]");
    if (!results) return;
    const matching = Array.from(results.querySelectorAll<HTMLAnchorElement>("a[data-search-result-id][href]")).filter(anchor =>
      anchor.pathname + anchor.search + anchor.hash === saved.result &&
      (saved.resultId === undefined || anchor.dataset.searchResultId === saved.resultId)
    );
    if (matching.length === 1) {
      stop();
      window.scrollTo({ top: saved.scrollY, behavior: "instant" });
      matching[0].focus({ preventScroll: true });
    } else if (timedOut || results.getAttribute("data-search-return-results") === "ready") {
      stop();
      results.querySelector<HTMLInputElement>("form[role=search] input")?.focus();
    }
  };
  const observer = new MutationObserver(() => restore());
  const frame = requestAnimationFrame(() => restore());
  const timeout = window.setTimeout(() => { restore(true); stop(); }, 10000);
  document.addEventListener("focusin", stop, { once: true });
  document.addEventListener("pointerdown", stop, { once: true });
  document.addEventListener("keydown", stop, { once: true });
  observer.observe(main, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-search-return-results"],
  });
  return stop;
}

export function SearchReturn() {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const dictionary = useDictionary();
  const [saved, setSaved] = useState<ResultContext | null>(null);
  const home = stripLocalePrefix(pathname) === "/";
  const route = routeKey(pathname, params.toString());

  useEffect(() => {
    const prior = parseSearchReturn(readSessionValue(SEARCH_RETURN_STORAGE_KEY), location.origin);
    if (!prior) {
      setSaved(null);
      return;
    }
    const source = savedRouteKey(prior.url);
    if (route !== source && route !== savedRouteKey(prior.result)) {
      removeSessionValue(SEARCH_RETURN_STORAGE_KEY);
      setSaved(null);
      return;
    }
    setSaved(prior);
    if (route === source) return restoreSearchResult(prior);
  }, [route]);

  if (home || !saved || route !== savedRouteKey(saved.result)) return null;
  return <div className="m3-search-return"><Link href={saved.url} onClick={event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); router.push(saved.url, { scroll: false });
  }}><span aria-hidden="true">←</span>{dictionary.m3.searchReturn}</Link></div>;
}
