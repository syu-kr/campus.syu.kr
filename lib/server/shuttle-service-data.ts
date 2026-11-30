import { readPublicDataBundle } from "@/lib/server/public-data";
import { getActivePublicData, publicDataFirebaseEnabled, type ActivePublicData } from "@/lib/server/public-data-storage";
import { shuttleContentVersion, shuttlePublicFiles } from "@/lib/server/shuttle-snapshot-version";
import { getHomePublicHolidays } from "@/lib/server/home-data";
import { unstable_rethrow } from "next/navigation";
import { parsePublicHolidaySnapshot } from "@/lib/public-holidays";
import { shuttleCalendarForBuses, withOfficialShuttleOrigins } from "@/lib/shuttle-regular";
import bundledBuses from "@/public/data/shuttle-bus-schedule.json";
import bundledCalendar from "@/public/data/shuttle-special-periods.json";
import importedBuses from "@/app/campus/bus-info/preview/data/shuttle-bus-schedule.json";
import importedCalendar from "@/app/campus/bus-info/preview/data/shuttle-special-periods.json";
import importedHolidayData from "@/app/campus/bus-info/preview/data/public-holidays.json";
import provenance from "@/app/campus/bus-info/preview/data/provenance.json";
import { applyConfirmedGuideCorrections } from "@/app/campus/bus-info/preview/service-guide-corrections";
import type { ShuttleBusSchedule, ShuttleSpecialPeriods } from "@/types";
import type { ShuttleServiceData } from "@/app/campus/bus-info/preview/service-data";

function scheduled(data: ShuttleServiceData): ShuttleServiceData {
  const corrected = applyConfirmedGuideCorrections(data);
  const buses = withOfficialShuttleOrigins(corrected.buses);
  return { ...corrected, buses, specialPeriods: shuttleCalendarForBuses(buses, corrected.specialPeriods) };
}

function bundledSchedule(holidays: ShuttleServiceData["holidays"], nowISO = new Date().toISOString()): ShuttleServiceData {
  return scheduled({
    buses: bundledBuses as ShuttleBusSchedule[], specialPeriods: bundledCalendar as ShuttleSpecialPeriods,
    holidays: { ...holidays, stale: true }, source: "bundled-fallback", version: "bundled", nowISO,
  });
}

export async function loadShuttleServiceData(operatingPreview = false, pinned?: ActivePublicData): Promise<ShuttleServiceData> {
  const importedHolidays = parsePublicHolidaySnapshot(importedHolidayData);
  if (operatingPreview) return scheduled({
    buses: importedBuses, specialPeriods: importedCalendar as ShuttleSpecialPeriods, holidays: importedHolidays,
    source: "imported-snapshot", version: provenance.scheduleVersion, retrievedAt: provenance.retrievedAt,
    nowISO: "2026-10-30T11:50:00+09:00",
  });

  let active = pinned;
  if (!active && publicDataFirebaseEnabled()) {
    try { active = await getActivePublicData(); }
    catch (error) {
      unstable_rethrow(error);
      return bundledSchedule(importedHolidays);
    }
  }
  const [result, health] = await Promise.allSettled([
    active ? readPublicDataBundle(shuttlePublicFiles, active) : readPublicDataBundle(shuttlePublicFiles),
    getHomePublicHolidays(active),
  ]);
  for (const entry of [result, health]) if (entry.status === "rejected") unstable_rethrow(entry.reason);
  if (pinned && result.status === "rejected") throw result.reason;
  if (pinned && health.status === "rejected") throw health.reason;
  const currentHolidays = health.status === "fulfilled" ? health.value : null;
  const holidays = active ? currentHolidays ?? { ...importedHolidays, stale: true }
    : currentHolidays && Date.parse(currentHolidays.lastSuccessAt ?? "") >= Date.parse(importedHolidays.lastSuccessAt ?? "")
      ? currentHolidays : importedHolidays;
  const nowISO = new Date().toISOString();
  if (result.status === "rejected") return bundledSchedule(holidays, nowISO);
  const snapshot = result.value;
  const resultData = scheduled({
    buses: snapshot.data["shuttle-bus-schedule.json"] as ShuttleBusSchedule[],
    specialPeriods: snapshot.data["shuttle-special-periods.json"] as ShuttleSpecialPeriods,
    holidays: snapshot.source === "bundled-fallback" ? { ...holidays, stale: true } : holidays,
    source: snapshot.source, version: snapshot.version, nowISO,
  });
  if (!active || snapshot.source !== "firebase-storage") return resultData;
  const scheduleVersion = shuttleContentVersion(active);
  const holidayFile = active.manifest.files["public-holidays.json"]?.sha256 ?? "";
  const holidayHealth = active.manifest.sourceHealth["public-holidays.json"];
  const version = [scheduleVersion, holidayFile, holidayHealth?.status ?? "", holidayHealth?.lastSuccessAt ?? ""].join(":");
  return { ...resultData, version, scheduleVersion, activeRevision: active.revision };
}
