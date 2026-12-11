import { NextResponse } from "next/server";
import http from "node:http";
import https from "node:https";
import type { BusLocation } from "@/types";
import { requireServerEnv } from "@/lib/server/env";
import { readBusLocation, toBusLocation, type ShuttleLocationDirection } from "@/lib/shuttle-location";
import {
  createShuttleChallengeBody,
  MAX_SHUTTLE_RESPONSE_BYTES,
  validateShuttleEndpoint,
} from "@/lib/server/shuttle-upstream";
import type { LiveDataResponse } from "@/types/live-data";

const SHUTTLE_LOCATION_SOURCE = "shuttle";
const SHUTTLE_CACHE_TTL_MS = 5 * 1000;
const SHUTTLE_STALE_RETENTION_MS = 10 * 60 * 1000;
const SHUTTLE_FORBIDDEN_COOLDOWN_MS = 5 * 60 * 1000;
const SHUTTLE_REQUEST_TIMEOUT_MS = 3500;
const MAX_SHUTTLE_ROWS = 100;
const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=5, stale-while-revalidate=30",
};
type ReceiverPositions = { locations: BusLocation[]; rejectedMeasurements: ShuttleLocationDirection[] };
type ReceiverFrame = ReceiverPositions & { timestamp: string; fetchedAt: number; expiresAt: number };
type ReceiverPayload = LiveDataResponse<BusLocation[]> & { rejectedMeasurements?: ShuttleLocationDirection[] };
type ReceiverCache = { latest?: ReceiverFrame; pending?: Promise<ReceiverFrame> };
const rawCache: ReceiverCache = {};
let collectorCache: { plan: string; cache: ReceiverCache } | undefined;

function cacheForPlan(plan?: string): ReceiverCache {
  if (plan === undefined) return rawCache;
  // Reset both the cached fix and the in-flight fetch when the operating plan changes.
  if (collectorCache?.plan !== plan) collectorCache = { plan, cache: {} };
  return collectorCache.cache;
}
// ponytail: 인스턴스 로컬 cooldown; 분산 차단이 필요해질 때 공유 저장소로 승격.
let upstreamBlockedUntil = 0;

interface ShuttleLocationPayload {
  returnCode?: string;
  data?: unknown[];
}

async function fetchShuttleLocations(confirmedPlan: boolean): Promise<ReceiverPositions> {
  if (Date.now() < upstreamBlockedUntil) {
    throw new Error("Shuttle location API cooldown is active");
  }

  const { url, referer, pageUrl } = validateShuttleEndpoint(
    requireServerEnv("SHUTTLE_LOCATION_URL"),
    requireServerEnv("SHUTTLE_REFERER"),
    requireServerEnv("SHUTTLE_PAGE_URL"),
  );
  const userAgent = requireServerEnv("SHUTTLE_USER_AGENT");
  let payload: ShuttleLocationPayload;

  try {
    const challengeHtml = await fetchTextFromUrl(pageUrl, {
      headers: {
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "ko,en-US;q=0.9,en;q=0.8",
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
        "Upgrade-Insecure-Requests": "1",
        "User-Agent": userAgent,
      },
    });
    const body = createShuttleChallengeBody(
      challengeHtml,
      requireServerEnv("SHUTTLE_CHALLENGE_SALT"),
    );
    const responseBody = await fetchTextFromUrl(url, {
      method: "POST",
      body,
      headers: {
        Accept: "application/json, text/javascript, */*; q=0.01",
        "Accept-Language": "ko,en-US;q=0.9,en;q=0.8",
        "Cache-Control": "no-cache",
        "Content-Length": Buffer.byteLength(body),
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        Origin: url.origin,
        Pragma: "no-cache",
        Referer: referer,
        "User-Agent": userAgent,
        "X-Requested-With": "XMLHttpRequest",
      },
    });

    try {
      payload = JSON.parse(responseBody) as ShuttleLocationPayload;
    } catch {
      throw new Error("Shuttle location API returned invalid JSON");
    }
  } catch (error) {
    if (getUpstreamStatusCode(error) === 403) {
      upstreamBlockedUntil = Date.now() + SHUTTLE_FORBIDDEN_COOLDOWN_MS;
    }
    throw error;
  }

  upstreamBlockedUntil = 0;

  if (payload.returnCode && payload.returnCode !== "200") {
    throw new Error(`Shuttle location API returned code ${payload.returnCode}`);
  }
  if (confirmedPlan && !Array.isArray(payload.data)) {
    throw new Error("Shuttle location API returned an invalid location list");
  }

  const rows = Array.isArray(payload.data) ? payload.data : [];
  if (rows.length > MAX_SHUTTLE_ROWS) {
    throw new Error("Shuttle location API returned too many rows");
  }

  const locations: BusLocation[] = [];
  const rejected = new Map<string, ShuttleLocationDirection>();
  for (const row of rows) {
    const read = confirmedPlan ? readBusLocation(row) : null;
    if (read && "rejectedMeasurement" in read) {
      const rejectedMeasurement = read.rejectedMeasurement;
      if (rejectedMeasurement.status !== 0) rejected.set(`${rejectedMeasurement.routeid}:${rejectedMeasurement.status}`, rejectedMeasurement);
      continue;
    }
    const location = confirmedPlan ? read?.location : toBusLocation(row);
    if (location && location.status !== 0) locations.push(location);
  }

  if (rows.length > 0 && locations.length === 0 && rejected.size === 0) {
    throw new Error("Shuttle location API returned no valid locations");
  }

  return { locations, rejectedMeasurements: [...rejected.values()] };
}

function fetchTextFromUrl(
  url: URL,
  options: {
    method?: "GET" | "POST";
    headers: Record<string, string | number>;
    body?: string;
  },
): Promise<string> {
  return new Promise((resolve, reject) => {
    const transport = url.protocol === "https:" ? https : http;
    const request = transport.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (url.protocol === "https:" ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: options.method ?? "GET",
        headers: options.headers,
      },
      (response) => {
        const chunks: Buffer[] = [];
        let receivedBytes = 0;
        let responseRejected = false;

        response.on("data", (chunk) => {
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          receivedBytes += buffer.byteLength;

          if (receivedBytes > MAX_SHUTTLE_RESPONSE_BYTES) {
            responseRejected = true;
            response.destroy();
            reject(new Error("Shuttle location API response is too large"));
            return;
          }

          chunks.push(buffer);
        });

        response.on("end", () => {
          if (responseRejected) return;

          const statusCode = response.statusCode ?? 0;
          const body = Buffer.concat(chunks).toString("utf8");

          if (statusCode < 200 || statusCode >= 300) {
            const error = new Error(
              `Shuttle location API ${options.method ?? "GET"} ${url.pathname} returned ${statusCode}`,
            ) as Error & { statusCode: number };
            error.statusCode = statusCode;
            reject(error);
            return;
          }

          resolve(body);
        });
        response.on("error", (error) => {
          if (!responseRejected) reject(error);
        });
      },
    );

    if (url.hostname === process.env.SHUTTLE_TRACE_HEADER_COMPAT_HOST) {
      // This explicitly configured upstream rejects the platform's tracing headers.
      request.removeHeader("x-vercel-id");
      request.removeHeader("x-invocation-id");
    }

    request.setTimeout(SHUTTLE_REQUEST_TIMEOUT_MS, () => {
      request.destroy(new Error("Shuttle location API request timed out"));
    });
    request.on("error", reject);
    if (options.body) request.write(options.body);
    request.end();
  });
}

function getUpstreamStatusCode(error: unknown): number | undefined {
  return error instanceof Error && "statusCode" in error
    ? Number(error.statusCode)
    : undefined;
}

export async function getShuttleReceiverLocations(plan?: string) {
  const now = Date.now(), cache = cacheForPlan(plan);
  try {
    if (cache.latest && cache.latest.expiresAt > now) {
      return shuttleJson(cache.latest);
    }

    cache.pending ??= fetchShuttleLocations(plan !== undefined).then(positions => {
      const fetchedAt = Date.now();
      const frame = { ...positions, timestamp: new Date(fetchedAt).toISOString(), fetchedAt, expiresAt: fetchedAt + SHUTTLE_CACHE_TTL_MS };
      cache.latest = frame;
      return frame;
    }).finally(() => { cache.pending = undefined; });
    const frame = await cache.pending;
    return shuttleJson(frame);
  } catch (error) {
    console.error("Failed to fetch shuttle bus locations:", error);

    if (cache.latest && cache.latest.fetchedAt + SHUTTLE_STALE_RETENTION_MS > now) {
      return shuttleJson(cache.latest, true);
    }

    return NextResponse.json(
      {
        success: false,
        source: SHUTTLE_LOCATION_SOURCE,
        error: "셔틀 위치 정보를 불러오지 못했습니다",
        data: [],
        timestamp: new Date().toISOString(),
        stale: false,
        sourceStatus: "error",
      } satisfies LiveDataResponse<BusLocation[]>,
      {
        status: 502,
        headers: PUBLIC_CACHE_HEADERS,
      },
    );
  }
}

function shuttleJson({ locations, timestamp, rejectedMeasurements }: ReceiverFrame, stale = false) {
  return NextResponse.json(
    {
      success: true,
      source: SHUTTLE_LOCATION_SOURCE,
      data: locations,
      timestamp,
      stale,
      sourceStatus: stale ? "stale" : "fresh",
      ...(!stale && rejectedMeasurements.length ? { rejectedMeasurements } : {}),
    } satisfies ReceiverPayload,
    {
      headers: {
        ...PUBLIC_CACHE_HEADERS,
        "X-Shuttle-Source": SHUTTLE_LOCATION_SOURCE,
        "X-Shuttle-Fetched-At": timestamp,
        ...(stale ? { "X-Shuttle-Stale": "1" } : {}),
      },
    },
  );
}
