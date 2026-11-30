import { loadShuttleServiceData } from "@/lib/server/shuttle-service-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await loadShuttleServiceData();
    return Response.json({ scheduleVersion: data.scheduleVersion ?? data.version, data }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ error: "셔틀 시간표를 불러오지 못했습니다." }, {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
  }
}
