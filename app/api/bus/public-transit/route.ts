import { NextResponse } from "next/server";
import { fetchPublicTransitArrivals, type PublicTransitArrivalsResult } from "@/lib/public-transit";
import { isPublicTransitStopId, PUBLIC_TRANSIT_STOP_IDS } from "@/lib/public-transit-status";
import { resolveTransitTimestamp } from "@/lib/server/transit-cache";
import type { BusArrivalsAtStop, PublicTransitResponse, PublicTransitStopId, PublicTransitStopStatuses } from "@/types/transit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRANSIT_CACHE_TTL_MS = 10 * 1000;
const TRANSIT_STALE_RETENTION_MS = 2 * 60 * 1000;
const TRANSIT_SOURCE = "public-transit-arrivals";
const TRANSIT_UNAVAILABLE = "대중교통 도착 정보를 불러오지 못했습니다";

type RetainedStop = { data: BusArrivalsAtStop; timestamp: string; until: number };
const retainedStops = new Map<PublicTransitStopId, RetainedStop>();
let cachedArrivals: { payload: PublicTransitResponse; expiresAt: number } | undefined;
let pendingArrivals: Promise<PublicTransitArrivalsResult> | undefined;

export async function GET() {
  if (cachedArrivals && cachedArrivals.expiresAt > Date.now()) {
    return jsonResponse(cachedArrivals.payload);
  }

  try {
    pendingArrivals ??= fetchPublicTransitArrivals().finally(() => {
      pendingArrivals = undefined;
    });

    const freshTransit = await pendingArrivals;
    const receivedAt = Date.now();
    const timestamp = new Date(receivedAt).toISOString();
    const stopStatuses = freshTransit.stopStatuses && { ...freshTransit.stopStatuses };
    let oldestFallback: string | undefined;
    let expiresAt = receivedAt + TRANSIT_CACHE_TTL_MS;
    const data = freshTransit.data.map((item) => {
      const id = item.stop.id;
      if (!isPublicTransitStopId(id)) return item;

      const group = stopStatuses?.[id];
      if (stopStatuses && group?.status === "error") {
        const previous = retainedStops.get(id);
        if (!previous || previous.until <= receivedAt) return item;

        if (!oldestFallback || previous.timestamp < oldestFallback) oldestFallback = previous.timestamp;
        expiresAt = Math.min(expiresAt, previous.until);
        stopStatuses[id] = { ...group, status: "stale", timestamp: previous.timestamp };
        return previous.data;
      }

      if (stopStatuses && group) stopStatuses[id] = { ...group, timestamp };
      if (!freshTransit.stale) {
        retainedStops.set(id, { data: item, timestamp, until: receivedAt + TRANSIT_STALE_RETENTION_MS });
      }
      return item;
    });

    const stale = Boolean(oldestFallback) || freshTransit.stale;
    const success = stale || freshTransit.sourceStatus !== "error";
    const payload: PublicTransitResponse = {
      success,
      source: TRANSIT_SOURCE,
      data: success ? data : [],
      timestamp: resolveTransitTimestamp(Boolean(oldestFallback), oldestFallback, timestamp),
      stale,
      sourceStatus: stale ? "stale" : freshTransit.sourceStatus,
      error: success ? freshTransit.error : TRANSIT_UNAVAILABLE,
      stopStatuses,
    };
    if (success) cachedArrivals = { payload, expiresAt };
    return jsonResponse(payload);
  } catch (error) {
    console.error("Failed to fetch public transit arrivals:", error);

    const now = Date.now();
    const stopStatuses: PublicTransitStopStatuses = {};
    const data: BusArrivalsAtStop[] = [];
    let oldestFallback: string | undefined;
    for (const id of PUBLIC_TRANSIT_STOP_IDS) {
      const previous = retainedStops.get(id);
      if (previous && previous.until > now) {
        data.push(previous.data);
        if (!oldestFallback || previous.timestamp < oldestFallback) oldestFallback = previous.timestamp;
        stopStatuses[id] = { status: "stale", timestamp: previous.timestamp };
      } else {
        stopStatuses[id] = { status: "error" };
      }
    }
    return jsonResponse({
      success: Boolean(oldestFallback),
      source: TRANSIT_SOURCE,
      error: oldestFallback ? undefined : TRANSIT_UNAVAILABLE,
      data,
      timestamp: oldestFallback ?? new Date(now).toISOString(),
      stale: Boolean(oldestFallback),
      sourceStatus: oldestFallback ? "stale" : "error",
      stopStatuses,
    });
  }
}

function jsonResponse(payload: PublicTransitResponse) {
  return NextResponse.json(payload, {
    status: payload.success ? 200 : 502,
    // Shared stale responses must not outlive the oldest stop's fallback window.
    headers: { "Cache-Control": payload.success && !payload.stale ? "public, s-maxage=10, stale-while-revalidate=20" : "no-store" },
  });
}
