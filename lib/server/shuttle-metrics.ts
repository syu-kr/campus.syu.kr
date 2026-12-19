import type { IncomingHttpHeaders } from "node:http";

type Usage = {
  reads?: number;
  writes?: number;
  attempts?: number;
  cacheHits?: number;
  cacheMisses?: number;
  documents?: number;
};

const totals = new Map<string, Usage>();
let flushAt = 0;

type ShuttlePhase = "configuration" | "html" | "challenge" | "positions" | "parse" | "shared-refresh" |
  "schedule-before-fetch" | "schedule-before-save" | "schedule-after-save" | "schedule-cache-recheck" | "save";
type ShuttleOutcome = "ok" | "unconfirmed" | "timeout" | "upstream" | "error";
export type ShuttleWaitStage = "socket" | "dns" | "connect" | "tls" | "headers" | "body";
export type ShuttleHttpPhase = "html" | "positions";

const SLOW_SHUTTLE_PHASE_MS = 750;
const UPSTREAM_SUCCESS_SAMPLE_INTERVAL_MS = 60_000;
const nextUpstreamSuccessSample: Record<ShuttleHttpPhase, number> = { html: 0, positions: 0 };

type ShuttleFrameStage = "parse" | "filter" | "store";
type ShuttleFrameMode = "passenger" | "legacy" | "field";
const frameOutcomes: Record<ShuttleFrameStage, ReadonlySet<string>> = {
  parse: new Set(["invalid-json", "invalid-payload", "provider-code", "invalid-list", "too-many-rows",
    "no-valid-rows", "empty", "filtered-inactive", "ready", "measurement-rejected"]),
  filter: new Set(["schedule-weekend", "schedule-unconfirmed", "schedule-closed", "receiver-http-error",
    "receiver-stale", "receiver-receipt-expired", "receiver-invalid-list", "receiver-invalid-json",
    "empty", "ready", "delayed", "closed", "schedule-changed", "measurement-expired"]),
  store: new Set(["saved", "duplicate-process-old", "duplicate-process-interval", "duplicate-process-empty",
    "duplicate-transaction-old", "duplicate-transaction-interval", "duplicate-transaction-empty",
    "duplicate-existing", "duplicate-field", "closed", "delayed", "measurement-expired", "schedule-changed", "error"]),
};
const frameCounters: Record<ShuttleFrameStage, ReadonlySet<string>> = {
  parse: new Set(["raw", "active", "inactive", "malformed", "rejectedMeasurement"]),
  filter: new Set(["receiverRows", "receiverRejectedDirections", "rejectedDirectionsOutsidePlan", "invalidRows",
    "directionRejectedAtReceipt", "timestampRejectedAtReceipt", "candidates", "duplicateRows",
    "directionRejectedAtSave", "expiredAtSave", "accepted", "delayedRoutes", "attempt"]),
  store: new Set(["rows", "receiptWrites", "stateWrites", "modelWrites"]),
};
const frameSamples = new Map<string, { signature: string; nextAt: number }>();

export function recordShuttleFrame(
  stage: ShuttleFrameStage, outcome: string, counts: Record<string, number>, mode: ShuttleFrameMode = "passenger",
) {
  if (!frameOutcomes[stage]?.has(outcome) || !["passenger", "legacy", "field"].includes(mode)) return;
  const summary: Record<string, number> = {};
  for (const name of [...frameCounters[stage]].sort()) {
    const value = counts[name];
    if (Number.isSafeInteger(value) && value >= 0) summary[name] = Math.min(value, 101);
  }
  const signature = JSON.stringify({ stage, mode, outcome, counts: summary });
  const key = `${stage}:${mode}`;
  const now = Date.now();
  const previous = frameSamples.get(key);
  if (previous?.signature === signature && now < previous.nextAt) return;
  frameSamples.set(key, { signature, nextAt: now + UPSTREAM_SUCCESS_SAMPLE_INTERVAL_MS });
  console.info("[shuttle-collection]", signature);
}

export class ShuttleTransportTimeout extends Error {
  override readonly name = "TimeoutError";

  constructor(readonly waitStage: ShuttleWaitStage) {
    super("Shuttle upstream request timed out");
  }
}

export async function measureShuttlePhase<T>(phase: ShuttlePhase, work: () => T | Promise<T>): Promise<T> {
  const started = performance.now();
  let outcome: ShuttleOutcome = "ok";
  let status: number | undefined;
  let waitStage: ShuttleWaitStage | undefined;
  try {
    const result = await work();
    if (phase.startsWith("schedule-") && result === undefined) outcome = "unconfirmed";
    return result;
  } catch (error) {
    if (error instanceof ShuttleTransportTimeout) waitStage = error.waitStage;
    if (error instanceof Error && "statusCode" in error && typeof error.statusCode === "number" &&
      Number.isInteger(error.statusCode) && error.statusCode >= 100 && error.statusCode <= 599) {
      status = error.statusCode;
    }
    outcome = error instanceof Error && error.name === "TimeoutError" ? "timeout" : status ? "upstream" : "error";
    throw error;
  } finally {
    const durationMs = Math.round(performance.now() - started);
    if (outcome !== "ok" || durationMs >= SLOW_SHUTTLE_PHASE_MS || process.env.SHUTTLE_PHASE_LOGS === "1") {
      const region = process.env.VERCEL_REGION;
      const metric = { phase, outcome, status, waitStage, durationMs, region: region && /^[a-z]{3}\d$/.test(region) ? region : "unknown" };
      if (outcome === "ok") console.info("[shuttle-phase]", JSON.stringify(metric));
      else console.warn("[shuttle-phase]", JSON.stringify(metric));
    }
  }
}

export function recordShuttleHttpResponse(
  phase: ShuttleHttpPhase,
  status: number,
  transport: "http" | "https",
  reusedSocket: boolean,
  headersMs: number,
  headers: Pick<IncomingHttpHeaders, "content-type" | "retry-after" | "www-authenticate">,
) {
  if (status !== 403) {
    const now = Date.now();
    if (status < 200 || status >= 300 || now < nextUpstreamSuccessSample[phase]) return;
    nextUpstreamSuccessSample[phase] = now + UPSTREAM_SUCCESS_SAMPLE_INTERVAL_MS;
  }

  const mediaType = headers["content-type"]?.split(";", 1)[0]?.trim().toLowerCase();
  const content = mediaType === "text/html" || mediaType === "application/xhtml+xml" ? "html" :
    mediaType === "application/json" ? "json" : mediaType === "text/plain" ? "text" : mediaType ? "other" : "missing";
  // The platform supplies request correlation. Emit only status, transport and bounded header categories.
  const metric = { phase, status, transport, reusedSocket, headersMs, content,
    hasRetryAfter: headers["retry-after"] !== undefined, hasAuthChallenge: headers["www-authenticate"] !== undefined };
  if (status === 403) console.warn("[shuttle-upstream-response]", JSON.stringify(metric));
  else console.info("[shuttle-upstream-response]", JSON.stringify(metric));
}

// Aggregate process-local counters in logs, without database writes or request identifiers.
export function recordShuttleMetric(name: string, usage: Usage) {
  if (process.env.FIRESTORE_USAGE_LOGS !== "1") return;
  if (!/^[a-z.-]{1,64}$/.test(name)) return;
  const previous = totals.get(name) ?? {};
  for (const key of ["reads", "writes", "attempts", "cacheHits", "cacheMisses", "documents"] as const) {
    const value = usage[key];
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
      previous[key] = (previous[key] ?? 0) + value;
    }
  }
  totals.set(name, previous);
  if (!flushAt) flushAt = Date.now() + 60_000;
  if (Date.now() >= flushAt) flushShuttleMetrics();
}

export function flushShuttleMetrics() {
  if (totals.size) console.info("[firestore-usage]", JSON.stringify(Object.fromEntries(totals)));
  totals.clear();
  flushAt = 0;
}
