import type { BusLocation } from "@/types";

const VALID_SHUTTLE_STATUSES = new Set<BusLocation["status"]>([0, 1, 2]);
const VALID_SHUTTLE_ROUTES = new Set<BusLocation["routeid"]>([1, 2, 3, 4]);

export const SHUTTLE_LOCATION_MAX_AGE_MS = 90_000;
export type ShuttleLocationDirection = Pick<BusLocation, "routeid" | "status">;

export function hasCurrentShuttleMeasurement(bus: Pick<BusLocation, "measuredAt">, now: number) {
  const { measuredAt } = bus;
  return measuredAt === undefined ||
    (Number.isSafeInteger(measuredAt) && measuredAt <= now && now - measuredAt < SHUTTLE_LOCATION_MAX_AGE_MS);
}

export function shuttleDelayedRouteIds(current: readonly Pick<BusLocation, "routeid">[], delayed: Iterable<number>): number[] {
  const liveRoutes = new Set<number>(current.map(bus => bus.routeid));
  return [...new Set(delayed)].filter(routeId => !liveRoutes.has(routeId)).sort((a, b) => a - b);
}

export function readBusLocation(item: unknown): { location: BusLocation } | { rejectedMeasurement: ShuttleLocationDirection } | null {
  const location = toBusLocation(item);
  if (!location) return null;
  if (location.measuredAt === undefined && Object.hasOwn(item as object, "measuredAt")) {
    return { rejectedMeasurement: { routeid: location.routeid, status: location.status } };
  }
  return { location };
}

function numericField(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim()) return Number(value);
  return NaN;
}

export function toBusLocation(item: unknown): BusLocation | null {
  if (!item || typeof item !== "object") return null;

  const record = item as Record<string, unknown>;
  const id = String(record.id ?? record.name ?? "").trim();
  const name = String(record.name ?? id).trim();
  const latitude = numericField(record.lat);
  const longitude = numericField(record.lon);
  const status = numericField(record.status);
  const routeid = numericField(record.routeid);
  const measuredAt = typeof record.measuredAt === "number" ? record.measuredAt :
    typeof record.measuredAt === "string" && /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(record.measuredAt)
      ? Date.parse(record.measuredAt) : NaN;

  if (
    !/^[A-Za-z0-9가-힣_-]{1,128}$/.test(id) ||
    !name ||
    name.length > 128 ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180 ||
    !Number.isInteger(status) ||
    !VALID_SHUTTLE_STATUSES.has(status as BusLocation["status"]) ||
    !Number.isInteger(routeid) ||
    !VALID_SHUTTLE_ROUTES.has(routeid as BusLocation["routeid"])
  ) {
    return null;
  }

  return {
    id,
    name,
    lat: String(latitude),
    lon: String(longitude),
    status: status as BusLocation["status"],
    routeid: routeid as BusLocation["routeid"],
    ...(Number.isSafeInteger(measuredAt) && measuredAt >= Date.UTC(2000, 0, 1) && measuredAt <= Date.now() ? { measuredAt } : {}),
  };
}
