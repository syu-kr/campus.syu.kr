import { createHash } from "node:crypto";
import type { DailyPushSlot } from "../lib/server/daily-push-slot";

type FirestoreValue = {
  stringValue?: unknown;
  timestampValue?: unknown;
  integerValue?: unknown;
  mapValue?: { fields?: Record<string, FirestoreValue> };
};
type FirestoreDocument = {
  name?: unknown;
  updateTime?: unknown;
  fields?: Record<string, FirestoreValue>;
};

const SCHEDULE_FIELDS = ["type", "status", "dedupeKey", "koreaDate", "targetDate", "scheduledAt", "updatedAt", "requestHash", "executedBy"];
const LOCK_FIELDS = ["status", "dedupe_key", "sent_at", "data.tokensCount", "data.successCount", "data.failureCount", "data.unsentCount", "request_hash",
  "legacy_scheduled_receipt.scheduled_at", "legacy_scheduled_receipt.started_at", "legacy_scheduled_receipt.request_hash"];
const UNCONFIRMED_STATUSES = ["success", "prepared", "dispatching", "held", "expired", "record-unconfirmed"];

export type DailyPushTerminalObservation = {
  state: "missing" | "unconfirmed" | "on-time" | "late" | "before-slot";
  status?: string;
  completedAt?: number;
  executedBy?: "cloud-scheduler" | "github-actions-manual" | "github-actions";
};

function readTimestamp(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(value)) return undefined;
  const time = Date.parse(value);
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 19) !== value.slice(0, 19)) return undefined;
  return time;
}

function readCount(value: FirestoreValue | undefined) {
  const count = value?.integerValue;
  if (typeof count !== "string" || !/^\d+$/.test(count)) return undefined;
  const parsed = Number(count);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

function readCompletionTime(doc: FirestoreDocument, field: string, scheduledAt: number) {
  const reportedAt = readTimestamp(doc.fields?.[field]?.timestampValue);
  const persistedAt = readTimestamp(doc.updateTime);
  // A result prepared before the deadline can still have committed after it.
  if (reportedAt === undefined || persistedAt === undefined) return undefined;
  return reportedAt < scheduledAt ? reportedAt : Math.max(reportedAt, persistedAt);
}

function completed(slot: DailyPushSlot, status: "sent" | "no-recipients", completedAt: number): DailyPushTerminalObservation {
  if (completedAt < slot.scheduledAt) return { state: "before-slot", status, completedAt };
  return { state: completedAt < slot.deadline ? "on-time" : "late", status, completedAt };
}

function readLegacyStart(slot: DailyPushSlot, lock: FirestoreDocument) {
  const receipt = lock.fields?.legacy_scheduled_receipt?.mapValue?.fields;
  const started = readTimestamp(receipt?.started_at?.timestampValue);
  const hash = receipt?.request_hash?.stringValue;
  if (readTimestamp(receipt?.scheduled_at?.timestampValue) !== slot.scheduledAt
    || started === undefined || started < slot.scheduledAt || started >= slot.deadline
    || typeof hash !== "string" || !/^[0-9a-f]{64}$/.test(hash) || hash !== lock.fields?.request_hash?.stringValue) return undefined;
  return started;
}

export async function readDailyPushTerminalObservation(
  project: string,
  slot: DailyPushSlot,
  get: (url: string) => Promise<unknown | undefined>,
): Promise<DailyPushTerminalObservation> {
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)) throw new Error("Invalid notification observer project ID.");
  const keyHash = createHash("sha256").update(slot.dedupeKey).digest("hex");
  async function readDocument(collection: string, mask: readonly string[]): Promise<FirestoreDocument | undefined> {
    const name = `projects/${project}/databases/(default)/documents/${collection}/${keyHash}`;
    const url = new URL(`https://firestore.googleapis.com/v1/${name}`);
    for (const field of mask) url.searchParams.append("mask.fieldPaths", field);
    const data = await get(url.href);
    if (data === undefined) return undefined;
    const doc = data as FirestoreDocument | null;
    return doc?.name === name ? doc : {};
  }

  const record = await readDocument("notifications_scheduled", SCHEDULE_FIELDS);
  const fields = record?.fields;
  const status = fields?.status?.stringValue;
  const outerUnconfirmed = status === "dispatching" || status === "held";
  const requestHash = fields?.requestHash?.stringValue;
  const recordedActor = fields?.executedBy?.stringValue;
  const executedBy = status === "success" || !record ? "github-actions"
    : recordedActor === "cloud-scheduler" || recordedActor === "github-actions-manual" ? recordedActor : undefined;
  if (record && (fields?.type?.stringValue !== "daily-summary" || fields.dedupeKey?.stringValue !== slot.dedupeKey
    || fields.koreaDate?.stringValue !== slot.koreaDate || fields.targetDate?.stringValue !== slot.targetDate)) {
    return { state: "unconfirmed" };
  }
  if (record && (outerUnconfirmed || status === "sent" || status === "no-recipients")
    && readTimestamp(fields?.scheduledAt?.timestampValue) !== slot.scheduledAt) {
    return { state: "unconfirmed" };
  }
  if (record && (status === "sent" || status === "no-recipients")) {
    const finishedAt = readCompletionTime(record, "updatedAt", slot.scheduledAt);
    if (finishedAt === undefined) return { state: "unconfirmed" };
    return { ...completed(slot, status, finishedAt), executedBy };
  }
  if (record && status !== "success" && !outerUnconfirmed) {
    return typeof status === "string" && UNCONFIRMED_STATUSES.includes(status)
      ? { state: "unconfirmed", status } : { state: "unconfirmed" };
  }
  if (outerUnconfirmed && (typeof requestHash !== "string" || !/^[0-9a-f]{64}$/.test(requestHash))) {
    return { state: "unconfirmed", status };
  }

  const lock = await readDocument("notification_send_locks", LOCK_FIELDS);
  if (!record && !lock) return { state: "missing" };
  // The receipt can commit even when the scheduler cannot confirm the send.
  const counts = lock?.fields?.data?.mapValue?.fields;
  const total = readCount(counts?.tokensCount);
  if (lock?.fields?.status?.stringValue === "sent" && lock.fields.dedupe_key?.stringValue === slot.dedupeKey
    && (!outerUnconfirmed || lock.fields.request_hash?.stringValue === requestHash)
    && total !== undefined && readCount(counts?.successCount) === total && readCount(counts?.failureCount) === 0
    && (counts?.unsentCount === undefined || readCount(counts.unsentCount) === 0)) {
    const finishedAt = readCompletionTime(lock, "sent_at", slot.scheduledAt);
    const legacyStart = record ? undefined : readLegacyStart(slot, lock);
    const sentAt = readTimestamp(lock.fields.sent_at?.timestampValue);
    if (finishedAt !== undefined && (record || (legacyStart !== undefined && sentAt !== undefined && sentAt >= legacyStart))) {
      return { ...completed(slot, total > 0 ? "sent" : "no-recipients", finishedAt), executedBy };
    }
  }
  return { state: "unconfirmed", status: typeof status === "string" ? status : undefined };
}
