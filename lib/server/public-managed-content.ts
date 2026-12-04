import { unstable_cache } from "next/cache";
import { createHash } from "node:crypto";
import { cache } from "react";
import type { PublicManagedContentMetadata, PublicManagedPublication, PublicBanner } from "@/types/managed-content";

export const PUBLIC_MANAGED_CONTENT_TAG = "site-managed-content-v2";

const readCachedRecords = unstable_cache(async () => {
  const { readPublishedManagedContentRecords } = await import("./managed-content");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      readPublishedManagedContentRecords(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Published content could not be loaded")), 4500); }),
    ]);
  } finally { clearTimeout(timer); }
}, [PUBLIC_MANAGED_CONTENT_TAG], { tags: [PUBLIC_MANAGED_CONTENT_TAG], revalidate: 30 });

export const getPublicManagedContentRecords = cache(async (): Promise<PublicManagedContentMetadata[]> => {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return [];
  return readCachedRecords();
});

export async function getPublicManagedContentRecord(id: string): Promise<PublicManagedPublication | null> {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return null;
  const { readPublishedManagedContentRecord } = await import("./managed-content");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      readPublishedManagedContentRecord(id),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Published content could not be loaded")), 4500); }),
    ]);
  } finally { clearTimeout(timer); }
}

export function isVisiblePublication(record: { archived: boolean; published: { startsAt: string | null; endsAt: string | null } | null }, now = Date.now()) {
  const publication = record.published;
  if (record.archived || !publication) return false;
  const starts = publication.startsAt ? Date.parse(publication.startsAt) : -Infinity;
  const ends = publication.endsAt ? Date.parse(publication.endsAt) : Infinity;
  return starts <= now && now < ends;
}

export async function getPublicBanners(placement: PublicBanner["placement"], now = Date.now()): Promise<PublicBanner[]> {
  try { return await readPublicBanners(placement, now); }
  catch {
    // A banner outage must not block campus services or reveal cached draft content.
    return [];
  }
}

export async function readPublicBanners(placement: PublicBanner["placement"], now = Date.now()): Promise<PublicBanner[]> {
  return readPublicBannerPlacements([placement], now);
}

export async function readPublicBannerPlacements(
  placements: readonly PublicBanner["placement"][],
  now = Date.now(),
): Promise<PublicBanner[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const records = await Promise.race([
      getPublicManagedContentRecords(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Banner read timed out")), 1000); }),
    ]);
    const visible = records.flatMap(record => {
      const publication = record.published;
      if (publication?.kind !== "banner" || !placements.includes(publication.placement) ||
          !isVisiblePublication(record, now)) return [];
      const revision = record.publishedRevision ??
        parseInt(createHash("sha256").update(JSON.stringify(publication)).digest("hex").slice(0, 8), 16);
      return [{ ...publication, id: record.id, revision }];
    });
    visible.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id, "en"));
    return placements.flatMap(placement => visible.filter(item => item.placement === placement).slice(0, 3));
  } finally { clearTimeout(timer); }
}
