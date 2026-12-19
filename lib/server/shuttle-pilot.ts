import { getShuttleReceiverLocations } from "./shuttle-receiver";
import { getKoreaDateTimeParts } from "../korea-time";
import { etaServiceDate } from "../shuttle-eta";
import { hasCurrentShuttleMeasurement, readBusLocation, SHUTTLE_LOCATION_MAX_AGE_MS, shuttleDelayedRouteIds, type ShuttleLocationDirection } from "../shuttle-location";
import type { BusLocation } from "@/types";
import { confirmShuttleData, shuttlePlans, type ConfirmedShuttleData } from "./shuttle-plan";
import { shuttleVehicleKey } from "./shuttle-vehicle";
import { pilotVisits, type PilotFieldEvent, type PilotObservation } from "../shuttle-observations";
import { savePilotSample } from "./shuttle-pilot-store";
import { ApiError } from "./http";
import { measureShuttlePhase, recordShuttleFrame, recordShuttleMetric } from "./shuttle-metrics";

type ShuttlePositions = {
  success: boolean; source: string; data: BusLocation[]; timestamp: string; stale: boolean;
  sourceStatus: string; collection: string; delayedRouteIds?: number[];
};

type ReceiverResult = {
  payload: ShuttlePositions;
  service?: ConfirmedShuttleData;
  planKeys?: string[];
};

type Plans = ReturnType<typeof shuttlePlans>;

function hasDirection(plans: Plans, bus: unknown): bus is ShuttleLocationDirection {
  if (!bus || typeof bus !== "object" || !("routeid" in bus) || !("status" in bus)) return false;
  const { routeid, status } = bus;
  return (status === 1 || status === 2) && plans.some(plan => plan.routeId === routeid && plan.vehicleStatuses.includes(status));
}

function receiverPlanKey(plan: ReturnType<typeof shuttlePlans>[number]) {
  return plan.key + ":" + plan.vehicleStatuses.join("");
}

let refresh: { key: string; promise: ReturnType<typeof receivePositions> } | undefined;

function empty(state: "closed" | "delayed", now = Date.now()): ShuttlePositions {
  return {
    success: true, source: "shuttle", data: [], timestamp: new Date(now).toISOString(),
    stale: state === "delayed", sourceStatus: state === "delayed" ? "stale" : "fresh", collection: state,
  };
}

function receiptExpired(receipt: number, now: number) {
  return !Number.isFinite(receipt) || receipt > now || now - receipt >= SHUTTLE_LOCATION_MAX_AGE_MS;
}

function scopedDelay(timestamp: string, delayedRouteIds: number[]): ShuttlePositions {
  return { success: true, source: "shuttle", data: [], timestamp, stale: true, sourceStatus: "stale",
    collection: "delayed", delayedRouteIds };
}

export function currentShuttlePositions(payload: ShuttlePositions, now = Date.now()): ShuttlePositions {
  if (payload.collection === "closed") return payload;
  if (receiptExpired(Date.parse(payload.timestamp), now)) return empty("delayed", now);
  const delayed: number[] = [];
  const data = payload.data.filter(bus => {
    if (hasCurrentShuttleMeasurement(bus, now)) return true;
    delayed.push(bus.routeid);
    return false;
  });
  if (!delayed.length) return payload;
  const { delayedRouteIds: previousDelayed, ...frame } = payload;
  const delayedRouteIds = shuttleDelayedRouteIds(data, [...(previousDelayed ?? []), ...delayed]);
  return data.length ? { ...frame, data, ...(delayedRouteIds.length ? { delayedRouteIds } : {}) }
    : scopedDelay(payload.timestamp, delayedRouteIds);
}

export function readPilotFieldEvent(value: unknown): PilotFieldEvent {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiError("현장 기록 형식이 올바르지 않습니다");
  const row = value as Record<string, unknown>;
  if (Object.keys(row).some(key => !["vehicleId", "visitId", "event", "observedAt"].includes(key)) ||
    typeof row.vehicleId !== "string" || !/^[A-Za-z0-9가-힣_-]{1,128}$/.test(row.vehicleId) ||
    typeof row.visitId !== "string" || !/^[a-z0-9-]{1,100}$/.test(row.visitId) ||
    typeof row.event !== "string" || !["arrival", "departure", "pass"].includes(row.event) || !Number.isSafeInteger(row.observedAt) ||
    Number(row.observedAt) > Date.now() + 5_000 || Date.now() - Number(row.observedAt) > 120_000) {
    throw new ApiError("차량·정류장·확인 시각을 다시 확인해 주세요");
  }
  return row as PilotFieldEvent;
}

export function pilotWeekend(now: Date) {
  const {dayOfWeek} = getKoreaDateTimeParts(now);
  return dayOfWeek === 0 || dayOfWeek === 6;
}

// Only the server's receiver can supply observations. The requester cannot submit coordinates, dates or trip IDs.
export async function pilotPositions(save: boolean, field?: PilotFieldEvent) {
  if (field) return currentShuttlePositions((await receivePositions(save, field)).payload);
  const key = `${process.env.VERCEL_ENV}:${save}:${Math.floor(Date.now() / 5_000)}`;
  if (refresh?.key === key) {
    const entry = refresh;
    recordShuttleMetric("collection.refresh", { cacheHits: 1 });
    const { payload, service, planKeys } = await measureShuttlePhase("shared-refresh", () => entry.promise);
    const current = currentShuttlePositions(payload);
    if (!service || (current.collection === "delayed" && !current.delayedRouteIds?.length)) return current;
    const latest = await measureShuttlePhase("schedule-cache-recheck", () => confirmShuttleData(service));
    if (!latest) return empty("closed");
    const open = shuttlePlans(latest, new Date()).filter(plan => plan.collectionOpen).map(receiverPlanKey);
    if (planKeys?.length === open.length && planKeys.every(plan => open.includes(plan))) return currentShuttlePositions(current);
    if (refresh === entry) refresh = undefined;
  }
  recordShuttleMetric("collection.refresh", { cacheMisses: 1 });
  const entry = { key, promise: receivePositions(save) };
  refresh = entry;
  void entry.promise.then(({ payload }) => {
    if (payload.collection === "delayed" && !payload.delayedRouteIds?.length && refresh === entry) refresh = undefined;
  }, () => undefined);
  void entry.promise.catch(() => { if (refresh === entry) refresh = undefined; });
  return currentShuttlePositions((await entry.promise).payload);
}

async function receivePositions(save: boolean, field?: PilotFieldEvent): Promise<ReceiverResult> {
  const counts: Record<string, number> = {};
  const report = (outcome: string) => recordShuttleFrame("filter", outcome, counts, field ? "field" : "passenger");
  const unavailable = (state: "closed" | "delayed", outcome: string = state, now?: number): ReceiverResult => {
    report(outcome);
    return { payload: empty(state, now) };
  };
  if (pilotWeekend(new Date())) return unavailable("closed", "schedule-weekend");
  const initial = await measureShuttlePhase("schedule-before-fetch", () => confirmShuttleData());
  if (!initial) return unavailable("closed", "schedule-unconfirmed");
  const initialPlans = shuttlePlans(initial, new Date()).filter(plan => plan.collectionOpen);
  if (!initialPlans.length) return unavailable("closed", "schedule-closed");

  const res = await getShuttleReceiverLocations(initialPlans.map(receiverPlanKey).join("."));
  if (!res.ok) {
    report("receiver-http-error");
    throw new Error("Shuttle receiver unavailable");
  }
  const value = await res.json().catch(error => {
    report("receiver-invalid-json");
    throw error;
  });
  if (!value || typeof value !== "object") {
    report("receiver-invalid-json");
    throw new Error("Invalid shuttle receiver payload");
  }
  const timestamp = typeof value.timestamp === "string" ? value.timestamp : "";
  const receipt = Date.parse(timestamp);
  if (Array.isArray(value.data)) counts.receiverRows = value.data.length;
  if (value.success !== true || value.stale !== false || value.sourceStatus !== "fresh") {
    return unavailable("delayed", "receiver-stale");
  }
  if (receiptExpired(receipt, Date.now())) return unavailable("delayed", "receiver-receipt-expired");
  if (!Array.isArray(value.data) || value.data.length > 100) return unavailable("delayed", "receiver-invalid-list");

  const atReceipt = shuttlePlans(initial, new Date(receipt)).filter(plan =>
    plan.collectionOpen && initialPlans.some(previous => previous.key === plan.key));
  const candidates: BusLocation[] = [];
  const receiverRejected: unknown[] = Array.isArray(value.rejectedMeasurements) ? value.rejectedMeasurements.slice(0, 8) : [];
  const rejectedMeasurements = receiverRejected.filter(row => hasDirection(atReceipt, row));
  counts.receiverRejectedDirections = receiverRejected.length;
  counts.rejectedDirectionsOutsidePlan = receiverRejected.length - rejectedMeasurements.length;
  counts.invalidRows = 0;
  counts.directionRejectedAtReceipt = 0;
  counts.timestampRejectedAtReceipt = 0;
  for (const item of value.data as unknown[]) {
    const read = readBusLocation(item);
    if (!read) {
      counts.invalidRows++;
      continue;
    }
    const direction = "location" in read ? read.location : read.rejectedMeasurement;
    if (!hasDirection(atReceipt, direction)) {
      counts.directionRejectedAtReceipt++;
      continue;
    }
    if ("location" in read && hasCurrentShuttleMeasurement(read.location, receipt)) candidates.push(read.location);
    else {
      rejectedMeasurements.push(direction);
      counts.timestampRejectedAtReceipt++;
    }
  }
  const seen = new Set<string>(), duplicates = new Set<string>();
  for (const bus of candidates) { if (seen.has(bus.id)) duplicates.add(bus.id); else seen.add(bus.id); }
  counts.candidates = candidates.length;
  counts.duplicateRows = candidates.filter(bus => duplicates.has(bus.id)).length;
  const day = etaServiceDate(receipt);
  let service = initial;
  for (let attempt = 0; attempt < 2; attempt++) {
    counts.attempt = attempt + 1;
    counts.directionRejectedAtSave = 0;
    counts.expiredAtSave = 0;
    counts.accepted = 0;
    counts.delayedRoutes = 0;
    const current = await measureShuttlePhase("schedule-before-save", () => confirmShuttleData(service));
    if (!current) return unavailable("closed", "schedule-unconfirmed");
    service = current;
    const now = Date.now();
    const open = (at: number) => shuttlePlans(current, new Date(at)).filter(plan => plan.collectionOpen);
    const eligible = open(now).filter(plan => atReceipt.some(previous => previous.key === plan.key));
    if (!eligible.length || etaServiceDate(now) !== day) return unavailable("closed", "schedule-closed");
    if (receiptExpired(receipt, now)) return unavailable("delayed", "receiver-receipt-expired", now);

    const matching = candidates.filter(bus => {
      if (duplicates.has(bus.id)) return false;
      if (hasDirection(eligible, bus)) return true;
      counts.directionRejectedAtSave++;
      return false;
    });
    const delayed = rejectedMeasurements.filter(bus => hasDirection(eligible, bus)).map(bus => bus.routeid);
    const data = matching.filter(bus => {
      if (hasCurrentShuttleMeasurement(bus, now)) return true;
      delayed.push(bus.routeid);
      counts.expiredAtSave++;
      return false;
    });
    const delayedRouteIds = shuttleDelayedRouteIds(data, delayed);
    counts.accepted = data.length;
    counts.delayedRoutes = delayedRouteIds.length;
    report(data.length ? "ready" : delayedRouteIds.length ? "delayed" : "empty");
    const result = (collection: string): ReceiverResult => ({
      payload: { success: true, source: "shuttle", stale: false, sourceStatus: "fresh", timestamp, data, collection,
        ...(delayedRouteIds.length ? { delayedRouteIds } : {}) },
      service: current, planKeys: eligible.map(receiverPlanKey),
    });
    if (!data.length && delayedRouteIds.length) {
      if (field) throw new ApiError("현재 수신된 차량을 다시 선택해 주세요", 409);
      return { ...result("delayed"), payload: scopedDelay(timestamp, delayedRouteIds) };
    }
    if (!save) return result("ready");
    if (process.env.VERCEL_ENV !== "production") return result("local");

    const rows: PilotObservation[] = data.map(bus => {
      const plan = eligible.find(item => item.routeId === bus.routeid)!;
      return {
        vehicleKey: shuttleVehicleKey(bus.id, receipt), routeId: bus.routeid as 1 | 2 | 3,
        lat: Number(bus.lat), lon: Number(bus.lon), status: bus.status as 1 | 2,
        observedAt: receipt, measuredAt: bus.measuredAt ?? receipt, measurementSource: bus.measuredAt === undefined ? "receiver" : "source",
        pattern: plan.pattern, planKey: plan.key,
        ...(bus.routeid === 1 && bus.status === 1 && plan.schoolDepartureOpen && { schoolDeparture: true }),
      };
    });
    let selected: typeof field & { vehicleKey: string } | undefined;
    if (field) {
      const index = data.findIndex(bus => bus.id === field.vehicleId);
      if (index < 0) throw new ApiError("현재 수신된 차량을 다시 선택해 주세요", 409);
      if (!pilotVisits(rows[index].routeId, rows[index].status, rows[index].schoolDeparture).some(visit => visit.id === field.visitId)) {
        throw new ApiError("차량 방향에 맞는 정류장을 선택해 주세요");
      }
      selected = { ...field, vehicleKey: rows[index].vehicleKey };
    }
    const scheduleBlock = (clock: number) => {
      const finalPlans = open(clock);
      if (etaServiceDate(clock) !== day || !finalPlans.some(plan => eligible.some(previous => previous.key === plan.key))) return "closed" as const;
      if (!eligible.every(plan => finalPlans.some(latest => receiverPlanKey(latest) === receiverPlanKey(plan)))) return "schedule-changed" as const;
      if (receiptExpired(receipt, clock)) return "delayed" as const;
    };
    const writeBlock = () => {
      const clock = Date.now();
      return scheduleBlock(clock) ?? (data.some(bus => !hasCurrentShuttleMeasurement(bus, clock)) ? "measurement-expired" as const : undefined);
    };
    const collection = await measureShuttlePhase("save", () => savePilotSample(rows, receipt, writeBlock, selected, current.activeRevision));
    if (collection === "schedule-changed" || (collection === "measurement-expired" && attempt === 0)) {
      report(collection);
      continue;
    }
    if (collection === "closed" || collection === "delayed") return unavailable(collection);
    if (collection === "measurement-expired" && field) throw new ApiError("현재 수신된 차량을 다시 선택해 주세요", 409);
    const latest = await measureShuttlePhase("schedule-after-save", () => confirmShuttleData(current));
    if (latest?.activeRevision !== current.activeRevision) {
      report("schedule-changed");
      continue;
    }
    const finalNow = Date.now();
    const blocked = scheduleBlock(finalNow);
    if (blocked === "schedule-changed") {
      report(blocked);
      continue;
    }
    if (blocked) return unavailable(blocked, blocked, finalNow);
    const output = result(data.length ? collection === "measurement-expired" ? "ready" : collection : "empty");
    return { ...output, payload: currentShuttlePositions(output.payload, finalNow) };
  }
  return unavailable("closed");
}
