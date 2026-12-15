"use client";

import { useQuery, type Query } from "@tanstack/react-query";

import { getCafeteriaWeekMenus } from "@/lib/cafeteria";
import { parseStudentRestaurantMenu, parseStudentRestaurantPublicUrl, type StudentRestaurantMenu } from "@/lib/student-restaurant";

type MenuQueryData = StudentRestaurantMenu & { firebaseFallback?: true };
export type StudentRestaurantInitialData = { menu: MenuQueryData; fetchedAt: number };
const MENU_REFRESH_MS = 30 * 60 * 1000;
const MISSING_WEEK_REFRESH_MS = 5 * 60 * 1000;
const FALLBACK_REFRESH_MS = 60_000;

async function fetchStudentRestaurantMenu(jsonUrl: string, firebaseDataEnabled: boolean): Promise<MenuQueryData> {
  if (!firebaseDataEnabled) parseStudentRestaurantPublicUrl(jsonUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch("/api/public-data/student-restaurant-1.json", {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
    const menu = parseStudentRestaurantMenu(await response.json());
    return firebaseDataEnabled && response.headers.get("x-public-data-source") === "bundled-fallback"
      ? { ...menu, firebaseFallback: true }
      : menu;
  } finally {
    clearTimeout(timeout);
  }
}

export function useStudentRestaurantMenu(today: string, firebaseDataEnabled = false, initial?: StudentRestaurantInitialData) {
  const jsonUrl = process.env.NEXT_PUBLIC_CAFETERIA_JSON_URL?.trim() ?? "";
  const isConfigured = firebaseDataEnabled || Boolean(jsonUrl);
  function menuRefreshInterval(query: Query<MenuQueryData>) {
    const menu = query.state.data;
    if (menu?.firebaseFallback) return FALLBACK_REFRESH_MS;
    if (menu && today && !getCafeteriaWeekMenus(menu.days, today).length) return MISSING_WEEK_REFRESH_MS;
    return MENU_REFRESH_MS;
  }
  const query = useQuery({
    queryKey: ["student-restaurant", firebaseDataEnabled ? "firebase" : jsonUrl],
    queryFn: () => fetchStudentRestaurantMenu(jsonUrl, firebaseDataEnabled),
    enabled: isConfigured,
    initialData: initial?.menu,
    initialDataUpdatedAt: initial?.fetchedAt,
    select: ({ updatedAt, weekStart, days }) => ({ updatedAt, weekStart, days }),
    staleTime: menuRefreshInterval,
    refetchInterval: menuRefreshInterval,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  });
  return { ...query, isConfigured };
}
