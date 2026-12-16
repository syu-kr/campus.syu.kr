import { createHash } from "node:crypto";
import { effectiveShuttlePlan, shuttleOperationalRoutes } from "../shuttle-service-window";
import { firebasePublicDataStore } from "./public-data-storage";
import { loadShuttleServiceData } from "./shuttle-service-data";

type OperationalData = Awaited<ReturnType<typeof loadShuttleServiceData>>;
export type ConfirmedShuttleData = OperationalData & { activeRevision: number };

export function shuttlePlans(data: OperationalData, now: Date) {
  return shuttleOperationalRoutes.flatMap((route, index) => {
    const plan = effectiveShuttlePlan(route, now, data.buses, data.specialPeriods, data.holidays);
    if (!plan) return [];
    const key = createHash("sha256")
      .update(JSON.stringify([route, plan.origin, plan.date, plan.pattern, plan.departures, plan.opensAt, plan.closesAt,
        ...(plan.schoolDepartures ? [plan.schoolDepartures, plan.schoolWindow, plan.stationWindow] : [])]))
      .digest("hex");
    return [{ ...plan, key, route, routeId: index + 1 }];
  });
}

/** Pin the timetable and holiday coverage to the latest authoritative active revision. */
export async function confirmShuttleData(data?: ConfirmedShuttleData): Promise<ConfirmedShuttleData | undefined> {
  try {
    const snapshot = data ?? await loadShuttleServiceData();
    if (snapshot.source !== "firebase-storage") return;
    const store = firebasePublicDataStore();
    let active = await store.readActive();
    for (let attempt = 0; active && attempt < 2; attempt++) {
      if (snapshot.activeRevision === active.revision) return { ...snapshot, activeRevision: active.revision };
      const current = await loadShuttleServiceData(false, active);
      if (current.source !== "firebase-storage" || current.activeRevision !== active.revision) return;
      const verified = await store.readActive();
      if (verified?.revision === active.revision) return { ...current, activeRevision: active.revision };
      active = verified;
    }
  } catch {
    // A missed confirmation leaves no active plan to use.
    return undefined;
  }
}
