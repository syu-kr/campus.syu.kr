import { createHash } from "node:crypto";
import type { DailyPushSlot } from "./daily-push-slot";

interface NotificationRequestIdentity {
  title: string;
  body: string;
  category: string;
  url?: string;
  announcementId?: string;
  dedupeKey?: string;
}

export function hashNotificationRequest(request: NotificationRequestIdentity) {
  return createHash("sha256")
    .update(JSON.stringify({
      title: request.title,
      body: request.body,
      category: request.category,
      url: request.url || "/",
      announcementId: request.announcementId || "",
      dedupeKey: request.dedupeKey || "",
    }))
    .digest("hex");
}

export function dailyPushNotificationRequest(copy: Pick<NotificationRequestIdentity, "title" | "body">, slot: DailyPushSlot) {
  return {
    title: copy.title.trim(),
    body: copy.body.trim(),
    category: "daily-summary",
    url: "/academic/announcements",
    dedupeKey: slot.dedupeKey,
    scheduledFor: slot.koreaDate,
  };
}
