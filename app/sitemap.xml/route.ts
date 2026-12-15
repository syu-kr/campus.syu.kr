import type { MetadataRoute } from "next";
import { AnnouncementSourceUnavailable } from "@/lib/server/announcement-unavailable";
import sitemap from "./entries";

export const dynamic = "force-dynamic";

function escapeXml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function serializeEntry(entry: MetadataRoute.Sitemap[number]) {
  const modified = entry.lastModified instanceof Date ? entry.lastModified.toISOString() : entry.lastModified;
  const links = Object.entries(entry.alternates?.languages ?? {}).map(([language, href]) =>
    '<xhtml:link rel="alternate" hreflang="' + escapeXml(language) + '" href="' + escapeXml(String(href)) + '" />',
  );
  return [
    "<url>", "<loc>" + escapeXml(entry.url) + "</loc>", ...links,
    modified && "<lastmod>" + escapeXml(modified) + "</lastmod>",
    entry.changeFrequency && "<changefreq>" + entry.changeFrequency + "</changefreq>",
    entry.priority != null && "<priority>" + entry.priority + "</priority>",
    "</url>",
  ].filter(Boolean).join("\n");
}

export async function GET() {
  try {
    const entries = await sitemap();
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
      ...entries.map(serializeEntry),
      "</urlset>",
    ].join("\n");
    return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
  } catch (error) {
    if (!(error instanceof AnnouncementSourceUnavailable)) throw error;
    // Never publish a truncated sitemap as a successful inventory.
    return new Response(null, {
      status: 503,
      headers: { "Retry-After": "300", "Cache-Control": "no-store" },
    });
  }
}
