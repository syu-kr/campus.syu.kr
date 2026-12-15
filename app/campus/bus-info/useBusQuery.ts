"use client";

import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";

const queryChanged = "syu:bus-query";

function subscribe(listener: () => void) {
  window.addEventListener(queryChanged, listener);
  window.addEventListener("popstate", listener);
  return () => {
    window.removeEventListener(queryChanged, listener);
    window.removeEventListener("popstate", listener);
  };
}

export function useBusQuery() {
  const params = useSearchParams();
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => params.toString());
  return new URLSearchParams(search);
}

export function replaceBusQuery(key: "tab" | "stop", value: string) {
  const params = new URLSearchParams(window.location.search);
  params.set(key, value);
  window.history.replaceState(null, "", "?" + params.toString() + window.location.hash);
  // The first click can precede the router's history subscription during hydration.
  window.dispatchEvent(new Event(queryChanged));
}
