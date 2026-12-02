import { readPublicBannerPlacements, readPublicBanners } from "@/lib/server/public-managed-content";
import type { PublicBanner } from "@/types/managed-content";

export const dynamic = "force-dynamic";

function isPlacement(value: string | null): value is PublicBanner["placement"] {
  return value === "home" || value === "site-top" || value === "popup";
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const placement = params.get("placement");
  const grouped = params.get("placements");
  const placements = grouped?.split(",").slice(0, 4);
  try {
    const headers = { "Cache-Control": "no-store" };
    if (grouped === null && isPlacement(placement)) {
      return Response.json({ banners: await readPublicBanners(placement) }, { headers });
    }
    if (placement === null && placements && placements.length <= 3 &&
        new Set(placements).size === placements.length && placements.every(isPlacement)) {
      return Response.json({ banners: await readPublicBannerPlacements(placements) }, { headers });
    }
    return Response.json({ error: "Unknown placement" }, { status: 400 });
  } catch {
    return Response.json({ error: "Banners unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
