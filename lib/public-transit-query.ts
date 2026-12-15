import type { Locale } from "@/lib/i18n";
import { liveDataRetry } from "@/lib/live-data-query";
import { fetchJson } from "@/lib/fetch-json";
import { isPublicTransitStopId } from "@/lib/public-transit-status";
import type { BusArrival, BusArrivalsAtStop, PublicTransitResponse } from "@/types";

type SerializedBusArrivalsAtStop = Omit<BusArrivalsAtStop, "lastUpdated"> & {
  lastUpdated: string;
};
type SerializedTransitStatusPayload =
  PublicTransitResponse<SerializedBusArrivalsAtStop[]>;

function isValidArrival(arrival: BusArrival) {
  return typeof arrival?.routeId === "string"
    && typeof arrival.routeName === "string" && arrival.routeName.trim().length > 0
    && [arrival.arrivalMsg1, arrival.nextStation1, arrival.nextStation2].every(
      value => value == null || typeof value === "string",
    )
    && [arrival.predictTime1, arrival.predictTime2, arrival.locationNo1, arrival.locationNo2, arrival.crowded1, arrival.crowded2].every(
      value => value == null || Number.isFinite(value),
    )
    && (!arrival.destination || (
      typeof arrival.destination.labelKo === "string" && typeof arrival.destination.labelEn === "string"
    ));
}

function isValidStop(item: SerializedBusArrivalsAtStop) {
  const stop = item?.stop;
  return isPublicTransitStopId(stop?.id)
    && (stop.direction === "up" || stop.direction === "down")
    && stop.id.endsWith(`-${stop.direction}`)
    && Array.isArray(item.arrivals) && item.arrivals.every(isValidArrival);
}

async function fetchPublicTransit(failureMessage: string, signal: AbortSignal): Promise<PublicTransitResponse> {
  const json = await fetchJson<SerializedTransitStatusPayload | null>("/api/bus/public-transit", {
    fallback: null,
    throwOnError: true,
    signal,
    timeoutMs: 9000,
  });

  // Both the home summary and bus details read from the same React Query cache.
  if (json?.success !== true || !Array.isArray(json.data) || !json.data.every(isValidStop)) {
    throw new Error(failureMessage);
  }

  return {
    ...json,
    data: json.data.map(item => ({ ...item, lastUpdated: new Date(item.lastUpdated) })),
  };
}

export function publicTransitQuery(locale: Locale, failureMessage: string) {
  return {
    ...liveDataRetry,
    queryKey: ["public-transit-arrivals", locale],
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchPublicTransit(failureMessage, signal),
    staleTime: 10_000,
    gcTime: 60_000,
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
  };
}
