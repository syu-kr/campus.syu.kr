import type { PublicTransitResponse, PublicTransitStopId } from "@/types/transit";

export const PUBLIC_TRANSIT_STOP_IDS: readonly PublicTransitStopId[] = [
  "jungmun-up", "jungmun-down", "humun-up", "humun-down",
];

export function isPublicTransitStopId(value: string): value is PublicTransitStopId {
  return PUBLIC_TRANSIT_STOP_IDS.some((id) => id === value);
}

export function readPublicTransitStopStatus(
  response: PublicTransitResponse | undefined,
  id: PublicTransitStopId,
) {
  const metadata = response?.stopStatuses?.[id];
  const status = metadata?.status;
  if (status === "fresh" || status === "partial" || status === "stale" || status === "error") {
    return metadata;
  }
}
