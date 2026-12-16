import { PUBLIC_HOLIDAY_MAX_AGE_MS } from "../public-holidays";
import { serviceVisits, shuttleVisitSequences } from "../shuttle-visits";
import { etaServiceDate, type EtaResponse } from "../shuttle-eta";
import { learningArrivals, scheduledShuttleTrips, nextScheduledShuttleArrivals, type TimingProfiles, type DeparturePlans } from "../shuttle-learning";
import { getKoreaDateTimeParts } from "../korea-time";
import { shuttleVehicleKey } from "./shuttle-vehicle";
import { confirmShuttleData, shuttlePlans, type ConfirmedShuttleData } from "./shuttle-plan";
import { readShuttleHistory, readShuttleModel, readShuttleState } from "./shuttle-eta-cache";
export { servicePattern } from "../shuttle-service-window";

let scheduledProfiles: { version: string; live: TimingProfiles; history: TimingProfiles; validUntil: number } | undefined;
const empty = (): EtaResponse => ({ status: "learning", arrivals: [] });

function forecastExpiry(data: ConfirmedShuttleData, plans: ReturnType<typeof shuttlePlans>, now: number) {
  const dayEnd = Date.parse(`${etaServiceDate(now)}T00:00:00+09:00`) + 86400_000;
  const holidayExpiry = Date.parse(data.holidays.lastSuccessAt ?? "") + PUBLIC_HOLIDAY_MAX_AGE_MS;
  if (!plans.length || !Number.isFinite(holidayExpiry)) return now;
  const nextOpening = Math.min(...plans.filter(plan => plan.opensAt > now).map(plan => plan.opensAt));
  const nextDirectionChange = Math.min(...plans.flatMap(plan => [plan.schoolWindow, plan.stationWindow])
    .flatMap(bounds => bounds ? [bounds.opensAt, bounds.closesAt] : []).filter(at => at > now));
  // A prior model may cover a short receiver outage within the same plan.
  const refreshAt = plans.some(plan => plan.collectionOpen) ? now + 5 * 60_000 : dayEnd;
  return Math.min(dayEnd, holidayExpiry, nextOpening, nextDirectionChange, refreshAt);
}

export async function readShuttleEta(vehicleId?: string, includeDirectional = false): Promise<EtaResponse> {
  if ([0, 6].includes(getKoreaDateTimeParts(new Date()).dayOfWeek)) return empty();
  const data = await confirmShuttleData();
  if (!data) return empty();

  const now = new Date(), day = etaServiceDate(+now);
  const planned = shuttlePlans(data, now);
  const version = JSON.stringify(planned.map(plan => plan.key));
  const prior = scheduledProfiles?.version === version && scheduledProfiles.validUntil > +now ? scheduledProfiles : undefined;
  const supportsLive = planned.some(plan => plan.collectionOpen);
  let state: Awaited<ReturnType<typeof readShuttleState>> = undefined;
  let profiles: TimingProfiles = {}, history: TimingProfiles = {};
  let outageExpiry = Infinity, degraded = false;
  if (supportsLive) {
    const [stateResult, historyResult] = await Promise.allSettled([readShuttleState(), readShuttleHistory(version)]);
    state = stateResult.status === "fulfilled" ? stateResult.value : undefined;
    const historyProfiles = historyResult.status === "fulfilled" ? historyResult.value : prior?.history;
    if (!historyProfiles) throw new Error("Shuttle history unavailable");
    history = historyProfiles;
    let model = state?.profiles;
    let reused = historyResult.status === "rejected";
    if (!model) {
      try { model = await readShuttleModel(); }
      catch { model = prior?.live; reused = true; }
    }
    if (!model) throw new Error("Shuttle model unavailable");
    profiles = model;
    if (reused && prior) outageExpiry = prior.validUntil;
    degraded = reused || stateResult.status === "rejected";
  } else if (planned.length && vehicleId === undefined) {
    if (prior) ({ live: profiles, history } = prior);
    else [history, profiles] = await Promise.all([readShuttleHistory(version), readShuttleModel()]);
  }

  const current = await confirmShuttleData(data);
  const readAt = Date.now();
  if (!current || etaServiceDate(readAt) !== day) return empty();
  const currentPlans = shuttlePlans(current, new Date(readAt));
  const unchanged = currentPlans.filter(plan => planned.some(previous => previous.key === plan.key));
  const unexpired = Math.min(outageExpiry, forecastExpiry(current, currentPlans, readAt));
  const context = {
    serviceDate: day, version: current.version, generatedAt: readAt,
    validUntil: Math.max(readAt, unexpired), ...(degraded && { degraded: true }),
  };
  if (!unchanged.length || unexpired <= readAt) {
    return { ...empty(), ...(vehicleId === undefined && { scheduledArrivals: [], trips: [] }), context };
  }
  if ((supportsLive || vehicleId === undefined) && unchanged.length === planned.length) scheduledProfiles = { version, live: profiles, history, validUntil: unexpired };
  const departures: DeparturePlans = Object.fromEntries(unchanged.map(plan => [plan.routeId, plan.departures]));
  const patterns = Object.fromEntries(unchanged.map(plan => [plan.routeId, plan.pattern]));
  const livePlans = Object.fromEntries(unchanged.filter(plan => plan.collectionOpen && plan.stationDepartureOpen !== false).map(plan => [plan.routeId, plan.departures]));
  const hwarangdae = unchanged.find(plan => plan.routeId === 1);
  const schoolDepartures = vehicleId !== undefined || includeDirectional ? hwarangdae?.schoolDepartures : undefined;
  const compatible = state && {
    ...state,
    runs: state.runs.filter(run => unchanged.some(plan => plan.collectionOpen && plan.routeId === run.routeId && plan.key === run.planKey && plan.vehicleStatuses.includes(run.status))),
  };
  const stopCounts = Object.fromEntries(unchanged.filter(plan => plan.stopCount).map(plan => [plan.routeId, plan.stopCount]));
  const arrivals = learningArrivals(compatible, history, livePlans, readAt, vehicleId === undefined ? undefined : shuttleVehicleKey(vehicleId, readAt), stopCounts,
    hwarangdae?.schoolDepartureOpen ? schoolDepartures : undefined)
    .map(arrival => {
      if (shuttleVisitSequences["hwarangdae-outbound"].some(visit => visit.id === arrival.visitId)) {
        return { ...arrival, validUntil: Math.min(arrival.validUntil, hwarangdae?.schoolWindow?.closesAt ?? unexpired, unexpired) };
      }
      const route = unchanged.find(plan => plan.collectionOpen && serviceVisits[plan.route].some(visit => visit.id === arrival.visitId));
      return { ...arrival, validUntil: Math.min(arrival.validUntil, route?.closesAt ?? unexpired, unexpired) };
    });
  const trips = vehicleId === undefined ? scheduledShuttleTrips(profiles, history, departures, patterns, readAt, unexpired, stopCounts, schoolDepartures) : [];
  return {
    status: "learning",
    arrivals,
    ...(vehicleId === undefined && { trips, scheduledArrivals: nextScheduledShuttleArrivals(trips, readAt) }),
    context,
  };
}
