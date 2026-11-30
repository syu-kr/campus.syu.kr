import type { PublicDataFile } from "../public-data-snapshot";
import type { ShuttleBusSchedule, ShuttleSpecialPeriod, ShuttleSpecialPeriods } from "../../types/transit";
import type { ShuttleDataOwnership } from "./public-data-storage";

export function ownershipAppliesToFile(file: PublicDataFile, ownership?: ShuttleDataOwnership) {
  return file === "shuttle-special-periods.json" && !!ownership?.specialIds.length ||
    file === "shuttle-bus-schedule.json" && !!ownership?.regularRouteIds.length;
}

function preserveOwnedRows<T extends { id: string }>(incoming: T[], active: T[], owned: Set<string>) {
  const existing = new Map(active.map(row => [row.id, row]));
  const merged = incoming.flatMap(row => {
    if (!owned.has(row.id)) return [row];
    const published = existing.get(row.id);
    return published ? [published] : [];
  });
  const present = new Set(incoming.map(row => row.id));
  return [...merged, ...active.filter(row => owned.has(row.id) && !present.has(row.id))];
}

function periodsOverlap(a: ShuttleSpecialPeriod, b: ShuttleSpecialPeriod) {
  if (a.routes.length && b.routes.length && !a.routes.includes("all") && !b.routes.includes("all") && !a.routes.some(route => b.routes.includes(route))) return false;
  if (a.applicableDates.length && b.applicableDates.length) return a.applicableDates.some(date => b.applicableDates.includes(date));
  if (a.applicableDates.length) return a.applicableDates.some(date => date >= b.startDate && date <= b.endDate);
  if (b.applicableDates.length) return b.applicableDates.some(date => date >= a.startDate && date <= a.endDate);
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

export function preserveOwnedShuttlePayload(file: PublicDataFile, incoming: Buffer, active: Buffer, ownership: ShuttleDataOwnership) {
  if (!ownershipAppliesToFile(file, ownership)) return incoming;
  if (file === "shuttle-bus-schedule.json") {
    const next = JSON.parse(incoming.toString("utf8")) as ShuttleBusSchedule[];
    const current = JSON.parse(active.toString("utf8")) as ShuttleBusSchedule[];
    const incomingById = new Map(next.map(row => [row.id, row]));
    const owned = new Set(ownership.regularRouteIds);
    const managed = current.map(row => {
      const updated = incomingById.get(row.id);
      if (!owned.has(row.id) || !updated) return row;
      const merged = { ...updated, schedules: row.schedules, lastUpdated: row.lastUpdated };
      if (row.regularProfiles !== undefined) merged.regularProfiles = row.regularProfiles;
      else delete merged.regularProfiles;
      return merged;
    });
    const rows = preserveOwnedRows(next, managed, owned);
    return JSON.stringify(rows) === JSON.stringify(current) ? active : Buffer.from(JSON.stringify(rows));
  }
  const next = JSON.parse(incoming.toString("utf8")) as ShuttleSpecialPeriods;
  const current = JSON.parse(active.toString("utf8")) as ShuttleSpecialPeriods;
  const managed = new Set(ownership.specialIds);
  const protectedPeriods = current.specialPeriods.filter(period => managed.has(period.id));
  const prior = new Map(current.specialPeriods.map(period => [period.id, period]));
  for (const period of next.specialPeriods) {
    if (!managed.has(period.id) && JSON.stringify(period) !== JSON.stringify(prior.get(period.id)) &&
        protectedPeriods.some(owned => periodsOverlap(period, owned))) {
      throw new Error(`Git shuttle special period ${period.id} conflicts with a managed schedule`);
    }
  }
  const merged = { ...next, specialPeriods: preserveOwnedRows(next.specialPeriods, current.specialPeriods, managed) };
  return JSON.stringify(merged) === JSON.stringify(current) ? active : Buffer.from(JSON.stringify(merged));
}
