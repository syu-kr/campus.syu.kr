import { createHash } from "node:crypto";
import type { ActivePublicData } from "./public-data-storage";

export const shuttlePublicFiles = ["shuttle-bus-schedule.json", "shuttle-special-periods.json"] as const;

export function shuttleContentVersion(active: ActivePublicData): string {
  const content = shuttlePublicFiles.map(file => active.manifest.files[file]?.sha256);
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}
