import { NextResponse } from "next/server";
import { getAnnouncementSummary, getAnnouncementSummaryWithSources } from "@/lib/server/announcements";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const includeSources = new URL(request.url).searchParams.get("includeSources") === "1";
  try {
    const data = await (includeSources ? getAnnouncementSummaryWithSources(12) : getAnnouncementSummary(12));

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch {
    if (includeSources) {
      return NextResponse.json({ items: [], sources: [] }, {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      });
    }
    return NextResponse.json([], {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  }
}
