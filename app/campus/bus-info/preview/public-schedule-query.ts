import { fetchJson } from "@/lib/fetch-json";
import type { ShuttleServiceData } from "./service-data";

export const publicShuttleScheduleQuery = {
  queryKey: ["public-shuttle-schedule"],
  queryFn: async ({ signal }: { signal: AbortSignal }) => {
    const result = await fetchJson<{ data: ShuttleServiceData } | null>("/api/shuttle-schedule", { signal, fallback: null, throwOnError: true });
    if (!result?.data) throw new Error("공개 셔틀 시간표를 불러오지 못했습니다.");
    return result.data;
  },
  staleTime: 15_000,
  refetchInterval: 45_000,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: "always",
  retry: false,
} as const;
