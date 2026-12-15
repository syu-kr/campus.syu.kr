import { createHash } from "node:crypto";
import { getCafeteriaWeekMenus } from "@/lib/cafeteria";
import type { StudentRestaurantMenu } from "@/lib/student-restaurant";
import { isPublicDataFile } from "@/lib/public-data-snapshot";
import { readPublicDataBundle } from "@/lib/server/public-data";
import { publicDataFirebaseEnabled } from "@/lib/server/public-data-storage";
import { shuttlePublicFiles } from "@/lib/server/shuttle-snapshot-version";
import { projectLegacyShuttleBuses, shuttleCalendarForBuses, shuttleKoreaDate, withOfficialShuttleOrigins } from "@/lib/shuttle-regular";
import type { ShuttleBusSchedule, ShuttleSpecialPeriods } from "@/types";

export const runtime = "nodejs";
export async function GET(request: Request, { params }: { params: Promise<{ fileName: string }> }) {
  const { fileName } = await params;
  if (!isPublicDataFile(fileName)) return Response.json({ error: "정보를 찾을 수 없습니다." }, { status: 404 });
  try {
    const isShuttle = shuttlePublicFiles.some(file => file === fileName);
    const now = new Date();
    const date = shuttleKoreaDate(now);
    const snapshot = await readPublicDataBundle(isShuttle ? shuttlePublicFiles : [fileName]);
    const shuttleBuses = isShuttle ? withOfficialShuttleOrigins(snapshot.data["shuttle-bus-schedule.json"] as ShuttleBusSchedule[]) : [];
    const calendar = isShuttle ? shuttleCalendarForBuses(shuttleBuses, snapshot.data["shuttle-special-periods.json"] as ShuttleSpecialPeriods) : undefined;
    const data = calendar ? fileName === "shuttle-bus-schedule.json"
      ? projectLegacyShuttleBuses(shuttleBuses, calendar, date, false, true) : calendar : snapshot.data[fileName];
    const json = JSON.stringify(data);
    const etag = `"${createHash("sha256").update(json).digest("hex")}"`;
    const secondsToMidnight = Math.floor((Date.parse(date + "T00:00:00+09:00") + 86_400_000 - now.getTime()) / 1000);
    const isManna = fileName === "student-restaurant-1.json";
    const firebaseMenuFallback = isManna && snapshot.source === "bundled-fallback" && publicDataFirebaseEnabled();
    const missingMenuWeek = isManna && !getCafeteriaWeekMenus((data as StudentRestaurantMenu).days, date).length;
    const standardCache = isShuttle || missingMenuWeek
      ? `public, max-age=0, s-maxage=${Math.min(30, secondsToMidnight)}, must-revalidate`
      : "public, max-age=60, stale-while-revalidate=300";
    const cache = firebaseMenuFallback ? "private, no-store" : standardCache;
    const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache, "X-Public-Data-Source": snapshot.source, "X-Public-Data-Version": snapshot.version, ETag: etag };
    if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
    return new Response(json, { headers });
  } catch { return Response.json({ error: "정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요." }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
