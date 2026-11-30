import { getShuttleReceiverLocations } from "./shuttle-receiver";
import { getKoreaDateTimeParts } from "../korea-time";
import { etaServiceDate } from "../shuttle-eta";
import { toBusLocation } from "../shuttle-location";
import type { BusLocation } from "@/types";
import { confirmShuttleData, shuttlePlans, type ConfirmedShuttleData } from "./shuttle-plan";
import { shuttleVehicleKey } from "./shuttle-vehicle";
import { pilotVisits, type PilotFieldEvent, type PilotObservation } from "../shuttle-observations";
import { savePilotSample } from "./shuttle-pilot-store";
import { ApiError } from "./http";
import { recordShuttleMetric } from "./shuttle-metrics";

type ReceiverResult = {
  payload: { success: boolean; source: string; data: BusLocation[]; timestamp: string; stale: boolean; sourceStatus: string; collection: string };
  service?: ConfirmedShuttleData;
  planKeys?: string[];
};

function receiverPlanKey(plan: ReturnType<typeof shuttlePlans>[number]) {
  return plan.key + ":" + plan.vehicleStatuses.join("");
}

let refresh: { key: string; promise: ReturnType<typeof receivePositions> } | undefined;

function empty(state: "closed" | "empty" | "delayed") {
  return {
    success: true, source: "shuttle", data: [], timestamp: new Date().toISOString(),
    stale: state === "delayed", sourceStatus: state === "delayed" ? "stale" : "fresh", collection: state,
  };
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
  if (field) return (await receivePositions(save, field)).payload;
  const key = `${process.env.VERCEL_ENV}:${save}:${Math.floor(Date.now() / 5_000)}`;
  if (refresh?.key === key) {
    const entry = refresh;
    recordShuttleMetric("collection.refresh", { cacheHits: 1 });
    const { payload, service, planKeys } = await entry.promise;
    if (Date.now() - Date.parse(payload.timestamp) >= 90_000) return empty("delayed");
    if (!service) return payload;
    const latest = await confirmShuttleData(service);
    if (!latest) return empty("closed");
    const open = shuttlePlans(latest, new Date()).filter(plan => plan.collectionOpen).map(receiverPlanKey);
    if (planKeys?.length === open.length && planKeys.every(plan => open.includes(plan))) return payload;
    if (refresh === entry) refresh = undefined;
  }
  recordShuttleMetric("collection.refresh", { cacheMisses: 1 });
  const entry = { key, promise: receivePositions(save) };
  refresh = entry;
  void entry.promise.then(({ payload }) => { if (payload.collection === "delayed" && refresh === entry) refresh = undefined; }, () => undefined);
  void entry.promise.catch(() => { if (refresh === entry) refresh = undefined; });
  return (await entry.promise).payload;
}

async function receivePositions(save: boolean, field?: PilotFieldEvent): Promise<ReceiverResult> {
  if (pilotWeekend(new Date())) return { payload: empty("closed") };
  const initial = await confirmShuttleData();
  if (!initial) return { payload: empty("closed") };
  const initialPlans = shuttlePlans(initial, new Date()).filter(plan => plan.collectionOpen);
  if (!initialPlans.length) return { payload: empty("closed") };

  const res = await getShuttleReceiverLocations(initialPlans.map(receiverPlanKey).join("."));
  if (!res.ok) throw new Error("Shuttle receiver unavailable");
  const value = await res.json();
  const receipt = typeof value.timestamp === "string" ? Date.parse(value.timestamp) : NaN;
  if (value.success !== true || value.stale !== false || value.sourceStatus !== "fresh" ||
    !Number.isFinite(receipt) || receipt > Date.now() || Date.now() - receipt >= 90_000 ||
    !Array.isArray(value.data) || value.data.length > 100) return { payload: empty("delayed") };

  const atReceipt = shuttlePlans(initial, new Date(receipt)).filter(plan =>
    plan.collectionOpen && initialPlans.some(previous => previous.key === plan.key));
  const candidates = (value.data as unknown[]).map(toBusLocation).filter((bus): bus is NonNullable<typeof bus> =>
    !!bus && bus.status !== 0 && atReceipt.some(plan => plan.routeId === bus.routeid && plan.vehicleStatuses.includes(bus.status)) &&
    (bus.measuredAt === undefined || (bus.measuredAt <= receipt && receipt - bus.measuredAt < 90_000)));
  const seen = new Set<string>(), duplicates = new Set<string>();
  for (const bus of candidates) { if (seen.has(bus.id)) duplicates.add(bus.id); else seen.add(bus.id); }
  const day = etaServiceDate(receipt);
  let service = initial;
  for (let attempt = 0; attempt < 2; attempt++) {
    const current = await confirmShuttleData(service);
    if (!current) return { payload: empty("closed") };
    service = current;
    const now = Date.now();
    const open = (at: number) => shuttlePlans(current, new Date(at)).filter(plan => plan.collectionOpen);
    const eligible = open(now).filter(plan => atReceipt.some(previous => previous.key === plan.key));
    if (!eligible.length || etaServiceDate(now) !== day) return { payload: empty("closed") };
    if (now - receipt >= 90_000) return { payload: empty("delayed") };

    const data = candidates.filter(bus => eligible.some(plan => plan.routeId === bus.routeid && plan.vehicleStatuses.includes(bus.status)) && !duplicates.has(bus.id));
    const result = (collection: string) => ({
      payload: { success: true, source: "shuttle", stale: false, sourceStatus: "fresh", timestamp: value.timestamp, data, collection },
      service: current, planKeys: eligible.map(receiverPlanKey),
    });
    if (!save) return result("ready");
    if (process.env.VERCEL_ENV !== "production") return result("local");

    const rows: PilotObservation[] = data.map(bus => {
      const plan = eligible.find(item => item.routeId === bus.routeid)!;
      return {
        vehicleKey: shuttleVehicleKey(bus.id, receipt), routeId: bus.routeid as 1 | 2 | 3,
        lat: Number(bus.lat), lon: Number(bus.lon), status: bus.status as 1 | 2,
        observedAt: receipt, measuredAt: bus.measuredAt ?? receipt, measurementSource: bus.measuredAt === undefined ? "receiver" : "source",
        pattern: plan.pattern, planKey: plan.key,
      };
    });
    let selected: typeof field & { vehicleKey: string } | undefined;
    if (field) {
      const index = data.findIndex(bus => bus.id === field.vehicleId);
      if (index < 0) throw new ApiError("현재 수신된 차량을 다시 선택해 주세요", 409);
      if (!pilotVisits(rows[index].routeId, rows[index].status).some(visit => visit.id === field.visitId)) {
        throw new ApiError("차량 방향에 맞는 정류장을 선택해 주세요");
      }
      selected = { ...field, vehicleKey: rows[index].vehicleKey };
    }
    const writeBlock = () => {
      const clock = Date.now(), finalPlans = open(clock);
      if (etaServiceDate(clock) !== day || !finalPlans.some(plan => eligible.some(previous => previous.key === plan.key))) return "closed" as const;
      if (!eligible.every(plan => finalPlans.some(latest => receiverPlanKey(latest) === receiverPlanKey(plan)))) return "schedule-changed" as const;
      if (clock - receipt >= 90_000) return "delayed" as const;
    };
    const collection = await savePilotSample(rows, receipt, writeBlock, selected, current.activeRevision);
    if (collection === "schedule-changed") continue;
    const blocked = writeBlock() ?? (collection === "closed" || collection === "delayed" ? collection : undefined);
    if (blocked === "schedule-changed") continue;
    if (blocked) return { payload: empty(blocked) };
    const latest = await confirmShuttleData(current);
    if (latest?.activeRevision !== current.activeRevision) continue;
    return data.length ? result(collection) : { ...result("empty"), payload: empty("empty") };
  }
  return { payload: empty("closed") };
}
