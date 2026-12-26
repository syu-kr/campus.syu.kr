import { randomUUID } from "node:crypto";
import { FieldValue, getFirestore, type Firestore, type Transaction } from "firebase-admin/firestore";
import type { ShuttleAdminRequestState } from "../../types/shuttle-admin";
import { initializeFirebaseAdmin } from "../firebaseAdmin";
import { publicDataFirebaseEnabled } from "./public-data-storage";

export const SHUTTLE_PUBLICATION_OUTBOX = "shuttle_admin_dispatch_outbox";
export const SHUTTLE_PUBLICATION_REQUESTS = "shuttle_admin_requests";

const OUTBOX_ID = /^([a-f0-9]{64})-([1-9]\d{0,14})$/;
const DISPATCH_LEASE_MS = 60_000;
export const SHUTTLE_QUEUE_WARNING_MS = 10 * 60_000;
const WORKER_ACK_WAIT_MS = 12 * 60_000;
const MAX_DISPATCH_ATTEMPTS = 6;
const RECONCILE_LIMIT = 10;
const rejectedWorkflowStatuses = new Set([400, 401, 403, 404, 422]);
const dispatchableStates = new Set<ShuttleAdminRequestState>(["queued", "processing", "verifying", "delayed"]);

export type ShuttlePublicationDispatcher = (requestId: string) => Promise<{ runId?: number }>;

export class ShuttleDispatchProviderError extends Error {
  constructor(readonly operation: "installation-token" | "workflow-dispatch", readonly status: number, message: string) {
    super(message);
  }
}

type OutboxItem = {
  requestId: string;
  sequence: number;
  createdAt: number;
  dueAt?: number;
  dispatchAfter?: number;
  queueWarned?: boolean;
  attempts: number;
  rejectedAttempts?: number;
  status: "pending" | "accepted" | "done" | "exhausted";
  leaseToken?: string;
};

type RequestDispatchState = {
  dispatchSequence?: number;
  activationRevision?: number;
  state: ShuttleAdminRequestState;
  lease?: { expiresAt: number } | null;
};

type DispatchResult = (
  | { state: "disabled" | "missing" | "waiting" | "done" | "exhausted" | "reclaimed" }
  | { state: "retry" | "exhausted"; attempts: number; providerDurationMs: number; operation?: string; providerStatus?: number }
  | { state: "accepted"; runId?: number; attempts: number; dispatchAgeMs: number; providerDurationMs: number }
) & { queueWaitMs?: number; exhaustedNow?: boolean };

export function isShuttlePublicationOutboxId(value: string) {
  return OUTBOX_ID.test(value);
}

export function shuttlePublicationDispatchEnabled() {
  return process.env.SHUTTLE_ADMIN_DISPATCH_ENABLED === "1" &&
    process.env.SHUTTLE_ADMIN_PUBLISH_ENABLED === "1" && publicDataFirebaseEnabled();
}

export function createShuttlePublicationOutbox(
  tx: Transaction, database: Firestore, requestId: string, sequence: number, now: number,
) {
  const id = `${requestId}-${sequence}`;
  if (!isShuttlePublicationOutboxId(id)) throw new Error("Invalid shuttle publication dispatch ID");
  const entry: OutboxItem = {
    requestId, sequence, createdAt: now, dueAt: now, attempts: 0, status: "pending",
  };
  tx.create(database.collection(SHUTTLE_PUBLICATION_OUTBOX).doc(id), entry);
}

export async function isExhaustedShuttleDispatchRetryable(
  tx: Transaction, database: Firestore, requestId: string, sequence: number,
) {
  const ref = database.collection(SHUTTLE_PUBLICATION_OUTBOX).doc(`${requestId}-${sequence}`);
  const item = (await tx.get(ref)).data() as OutboxItem | undefined;
  return item?.requestId === requestId && item.sequence === sequence && item.status === "exhausted" &&
    item.attempts === MAX_DISPATCH_ATTEMPTS && item.rejectedAttempts === item.attempts;
}

function firestore() {
  initializeFirebaseAdmin();
  return getFirestore();
}

// Preserve a single observation at ten minutes even if all six attempts failed sooner.
function exhaustDispatch(item: OutboxItem, queueWaitMs?: number) {
  const warned = item.queueWarned || queueWaitMs !== undefined;
  return {
    status: "exhausted",
    dueAt: warned ? FieldValue.delete() : item.createdAt + SHUTTLE_QUEUE_WARNING_MS,
    ...(warned ? { queueWarned: true } : {}),
    dispatchAfter: FieldValue.delete(),
    leaseToken: FieldValue.delete(),
  };
}

async function claimShuttlePublicationDispatch(database: Firestore, outboxId: string, token: string) {
  const parsed = OUTBOX_ID.exec(outboxId);
  if (!parsed) throw new Error("Invalid shuttle publication dispatch ID");
  const [, requestId, sequence] = parsed;
  const outbox = database.collection(SHUTTLE_PUBLICATION_OUTBOX).doc(outboxId);
  const requestRef = database.collection(SHUTTLE_PUBLICATION_REQUESTS).doc(requestId);
  return database.runTransaction(async tx => {
    const item = (await tx.get(outbox)).data() as OutboxItem | undefined;
    if (!item) return { state: "missing" } as const;
    const now = Date.now();
    if (item.status === "done") return { state: "done" } as const;
    if (item.dueAt === undefined || item.dueAt > now) {
      return { state: item.status === "exhausted" ? "exhausted" : "waiting" } as const;
    }
    if (item.requestId !== requestId || item.sequence !== Number(sequence)) {
      throw new Error("Shuttle publication dispatch fields do not match its ID");
    }
    // The courier needs request state only. The timetable body can be hundreds of KiB.
    const [snapshot] = await tx.getAll(requestRef, { fieldMask: ["dispatchSequence", "state", "lease"] });
    const request = snapshot.data() as RequestDispatchState | undefined;
    const queueAge = Math.max(0, now - item.createdAt);
    const queueWaitMs = request?.dispatchSequence === item.sequence && request.state === "queued" &&
      !item.queueWarned && queueAge >= SHUTTLE_QUEUE_WARNING_MS ? queueAge : undefined;
    const queueWarning = queueWaitMs === undefined ? {} : { queueWarned: true };
    if (item.status === "exhausted") {
      tx.update(outbox, { dueAt: FieldValue.delete(), ...queueWarning });
      return { state: "exhausted", queueWaitMs } as const;
    }
    if (!request || request.dispatchSequence !== item.sequence || !dispatchableStates.has(request.state)) {
      tx.update(outbox, { status: "done", dueAt: FieldValue.delete(), dispatchAfter: FieldValue.delete(), leaseToken: FieldValue.delete() });
      return { state: "done" } as const;
    }
    if (item.dispatchAfter !== undefined && item.dispatchAfter > now) {
      // The early queue check must leave the original retry deadline in force.
      tx.update(outbox, { dueAt: item.dispatchAfter, dispatchAfter: FieldValue.delete(), ...queueWarning });
      return { state: "waiting", queueWaitMs } as const;
    }
    if (request.state === "processing" && request.lease && request.lease.expiresAt > now) {
      tx.update(outbox, { dueAt: request.lease.expiresAt });
      return { state: "waiting" } as const;
    }
    if (item.attempts >= MAX_DISPATCH_ATTEMPTS) {
      tx.update(outbox, exhaustDispatch(item, queueWaitMs));
      return { state: "exhausted", queueWaitMs, exhaustedNow: true } as const;
    }
    const attempts = item.attempts + 1;
    tx.update(outbox, { attempts, dueAt: now + DISPATCH_LEASE_MS, dispatchAfter: FieldValue.delete(), leaseToken: token, ...queueWarning });
    return { state: "claimed", requestId, createdAt: item.createdAt, attempts, queueWaitMs } as const;
  });
}

function nextDispatchSchedule(item: OutboxItem, dispatchAfter: number) {
  const warningAt = item.createdAt + SHUTTLE_QUEUE_WARNING_MS;
  if (!item.queueWarned && warningAt < dispatchAfter) return { dueAt: warningAt, dispatchAfter };
  return { dueAt: dispatchAfter, dispatchAfter: FieldValue.delete() };
}

export async function processShuttlePublicationDispatch(
  outboxId: string, dispatch: ShuttlePublicationDispatcher,
): Promise<DispatchResult> {
  if (!shuttlePublicationDispatchEnabled()) return { state: "disabled" };
  const database = firestore(), token = randomUUID();
  const claimed = await claimShuttlePublicationDispatch(database, outboxId, token);
  if (claimed.state !== "claimed") return claimed;

  const startedAt = Date.now();
  let receipt: Awaited<ReturnType<ShuttlePublicationDispatcher>> | undefined;
  let providerFailure: ShuttleDispatchProviderError | undefined;
  try { receipt = await dispatch(claimed.requestId); }
  catch (error) { if (error instanceof ShuttleDispatchProviderError) providerFailure = error; }
  const finishedAt = Date.now();
  const providerDurationMs = Math.max(0, finishedAt - startedAt);
  const outbox = database.collection(SHUTTLE_PUBLICATION_OUTBOX).doc(outboxId);
  return database.runTransaction(async tx => {
    const current = (await tx.get(outbox)).data() as OutboxItem | undefined;
    if (current?.leaseToken !== token) return { state: "reclaimed" };
    if (receipt) {
      tx.update(outbox, {
        status: "accepted",
        dispatchedAt: finishedAt,
        workflowRunId: receipt.runId ?? FieldValue.delete(),
        ...nextDispatchSchedule(current, finishedAt + WORKER_ACK_WAIT_MS),
        leaseToken: FieldValue.delete(),
      });
      return {
        state: "accepted", runId: receipt.runId, attempts: claimed.attempts,
        dispatchAgeMs: Math.max(0, finishedAt - claimed.createdAt),
        providerDurationMs,
        queueWaitMs: claimed.queueWaitMs,
      };
    }
    const exhausted = claimed.attempts >= MAX_DISPATCH_ATTEMPTS;
    const rejected = providerFailure && (
      providerFailure.operation === "installation-token" || rejectedWorkflowStatuses.has(providerFailure.status)
    );
    // An accepted or unrecorded result leaves this count below the number of attempts.
    const rejectedAttempts = (current.rejectedAttempts ?? 0) + (rejected ? 1 : 0);
    if (exhausted && rejectedAttempts === claimed.attempts) {
      const requestRef = database.collection(SHUTTLE_PUBLICATION_REQUESTS).doc(claimed.requestId);
      const [snapshot] = await tx.getAll(requestRef, { fieldMask: ["dispatchSequence", "state", "lease", "activationRevision"] });
      const request = snapshot.data() as RequestDispatchState | undefined;
      if (request?.dispatchSequence === current.sequence && request.state === "queued" &&
          !request.activationRevision && (!request.lease || request.lease.expiresAt <= finishedAt)) {
        tx.update(requestRef, { dispatchRetryable: true });
      }
    }
    const retryDelay = Math.min(15_000 * 2 ** (claimed.attempts - 1), 5 * 60_000);
    tx.update(outbox, {
      ...(rejected ? { rejectedAttempts } : {}),
      ...(exhausted
        ? exhaustDispatch(current)
        : { status: "pending", ...nextDispatchSchedule(current, finishedAt + retryDelay), leaseToken: FieldValue.delete() }),
    });
    return {
      state: exhausted ? "exhausted" : "retry", attempts: claimed.attempts, providerDurationMs,
      queueWaitMs: claimed.queueWaitMs,
      ...(exhausted ? { exhaustedNow: true } : {}),
      ...(providerFailure ? { operation: providerFailure.operation, providerStatus: providerFailure.status } : {}),
    };
  });
}

export async function reconcileShuttlePublicationDispatches(dispatch: ShuttlePublicationDispatcher) {
  if (!shuttlePublicationDispatchEnabled()) return { scanned: 0, oldestDueAgeMs: 0, results: [], failed: 0 };
  const now = Date.now();
  const due = await firestore().collection(SHUTTLE_PUBLICATION_OUTBOX)
    .where("dueAt", "<=", now).orderBy("dueAt").limit(RECONCILE_LIMIT).get();
  const results = await Promise.allSettled(due.docs.map(document => processShuttlePublicationDispatch(document.id, dispatch)));
  return {
    scanned: due.size,
    oldestDueAgeMs: Math.max(0, ...due.docs.map(document => now - (document.get("createdAt") as OutboxItem["createdAt"]))),
    results: results.flatMap(result => result.status === "fulfilled" ? [result.value] : []),
    failed: results.filter(result => result.status === "rejected").length,
  };
}
