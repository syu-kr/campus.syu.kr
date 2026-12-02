import type { ShuttleAdminDraft, ShuttleAdminRecordQuery, ShuttleAdminRecordScope } from "../types/shuttle-admin";
import type { ShuttleRegularProfile } from "../types/transit";
import { matchesRegularWeekday } from "./shuttle-regular";

type QueryScope = Pick<ShuttleAdminRecordQuery, "routeId" | "date">;

export function matchesShuttleAdminRegularScope(
  profile: Pick<ShuttleRegularProfile, "routeId" | "startDate" | "endDate" | "dayGroup">,
  { routeId, date }: QueryScope,
) {
  return (!routeId || profile.routeId === routeId) && (!date
    || profile.startDate <= date && date <= profile.endDate && matchesRegularWeekday(profile.dayGroup, date));
}

export function matchesShuttleAdminDraft(draft: ShuttleAdminDraft, scope: QueryScope) {
  const { routeId, date } = scope;
  if (!routeId && !date) return true;
  return draft.kind === "special"
    ? draft.rows.some(row => (!routeId || row.routeId === routeId) && (!date || row.dates.includes(date)))
    : draft.profiles.some(profile => matchesShuttleAdminRegularScope(profile, scope));
}

export function matchesShuttleAdminRecord(record: ShuttleAdminRecordScope, scope: QueryScope) {
  const { routeId, date } = scope;
  if (!date) return !routeId || record.routeIds.includes(routeId);
  if (record.routeDates?.some(pair => pair.date === date && (!routeId || pair.routeId === routeId))) return true;
  if (record.regularScopes?.some(profile => matchesShuttleAdminRegularScope(profile, scope))) return true;
  return record.routeDates === undefined && !record.regularScopes?.length
    && record.dates.includes(date) && (!routeId || record.routeIds.includes(routeId));
}
