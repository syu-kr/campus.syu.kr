import { createHash } from "node:crypto";
import { Timestamp, type DocumentData, type Firestore } from "firebase-admin/firestore";
import type { DailyPushStore, DailyPushRecord } from "./daily-push-scheduled";
import type { DailyPushSlot } from "./daily-push-slot";
import { dailyPushNotificationRequest, hashNotificationRequest } from "./notification-send-request";

function readRecord(data: DocumentData | undefined): DailyPushRecord | undefined {
  if (!data) return undefined;
  if (data.status === "success") return { status: "already-processed" };
  if (data.status === "prepared" && typeof data.payload?.title === "string" && typeof data.payload.body === "string"
    && typeof data.payload.dataVersion === "string") {
    return { status: "prepared", payload: data.payload };
  }
  if (data.status === "sent" || data.status === "no-recipients" || data.status === "expired" || data.status === "dispatching") {
    return { status: data.status };
  }
  return { status: "held" };
}

export function createDailyPushStore(
  db: Firestore,
  slot: DailyPushSlot,
  executedBy: "cloud-scheduler" | "github-actions-manual" = "cloud-scheduler",
): DailyPushStore {
  const id = createHash("sha256").update(slot.dedupeKey).digest("hex");
  const ref = db.collection("notifications_scheduled").doc(id);
  return {
    async read() {
      return readRecord((await ref.get()).data());
    },
    prepare(payload) {
      return db.runTransaction(async transaction => {
        const existing = readRecord((await transaction.get(ref)).data());
        if (existing) return existing;
        const record = { status: "prepared", payload } as const;
        transaction.create(ref, {
          ...record, type: "daily-summary", dedupeKey: slot.dedupeKey,
          koreaDate: slot.koreaDate, targetDate: slot.targetDate,
          scheduledAt: Timestamp.fromMillis(slot.scheduledAt),
          timestamp: Timestamp.now(), expires_at: Timestamp.fromMillis(slot.deadline + 90 * 86_400_000),
        });
        return record;
      });
    },
    claim() {
      return db.runTransaction(async transaction => {
        const existing = readRecord((await transaction.get(ref)).data());
        if (existing?.status !== "prepared") return false;
        transaction.update(ref, {
          status: "dispatching", executedBy,
          requestHash: hashNotificationRequest(dailyPushNotificationRequest(existing.payload, slot)),
          updatedAt: Timestamp.now(),
        });
        return true;
      });
    },
    async finish(status) {
      await db.runTransaction(async transaction => {
        const existing = readRecord((await transaction.get(ref)).data());
        if (existing?.status === "dispatching") transaction.update(ref, { status, updatedAt: Timestamp.now() });
      });
    },
  };
}
