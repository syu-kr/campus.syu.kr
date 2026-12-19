import { createHash } from "node:crypto";
import { advancePilotObservation, type PilotEvent, type PilotFieldEvent, type PilotObservation } from "../shuttle-observations";
import { getFirestore, admin } from "./firestore";
import { etaServiceDate } from "../shuttle-eta";
import { advanceShuttleLearning, type LearningState } from "../shuttle-learning";
import { publishShuttleState } from "./shuttle-eta-cache";
import { recordShuttleFrame, recordShuttleMetric } from "./shuttle-metrics";
import { activePublicDataReference } from "./public-data-storage";

type Cursor = ReturnType<typeof advancePilotObservation>["state"];
type StoredState = LearningState & { cursors?: Cursor[]; lastFrameEmpty?: boolean; revision?: number };
type Field = PilotFieldEvent & { vehicleKey: string };
type WriteBlock = () => "closed" | "delayed" | "measurement-expired" | "schedule-changed" | undefined;
type SavedReceipt = { at: number; empty: boolean };
const SAVE_INTERVAL_MS = 60_000;
let pending: Promise<string> | undefined;
let lastSavedReceipt: SavedReceipt | undefined;
let nextEmptyReadAt = -Infinity;

function intervalSuppression(receipt: number, empty: boolean, saved: SavedReceipt | undefined) {
  if (!saved) return;
  if (receipt <= saved.at) return "old" as const;
  // The first newer vehicle can recover an empty state. Other automatic receipts keep the elapsed-time limit.
  if ((empty || !saved.empty) && receipt - saved.at < SAVE_INTERVAL_MS) return "interval" as const;
}

function reportStoreDecision(rows: number, field: Field | undefined, result: string, outcome = result,
  receiptWrites = 0, stateWrites = 0, modelWrites = 0) {
  recordShuttleFrame("store", outcome, { rows, receiptWrites, stateWrites, modelWrites }, field ? "field" : "passenger");
  return result;
}

export async function savePilotSample(rows: PilotObservation[], receipt: number, writeBlock: WriteBlock, field?: Field, expectedRevision?: number): Promise<string> {
  const finish = (result: string, outcome = result) => reportStoreDecision(rows.length, field, result, outcome);
  const fail = (error: unknown): never => { finish("error"); throw error; };
  const blocked = writeBlock();
  if (blocked) return finish(blocked);
  const save = () => saveFrame(rows, receipt, writeBlock, field, expectedRevision).catch(fail);
  if (!field) {
    const empty = rows.length === 0;
    const suppression = () => {
      const interval = intervalSuppression(receipt, empty, lastSavedReceipt);
      if (interval) return `duplicate-process-${interval}`;
      if (empty && receipt < nextEmptyReadAt) return "duplicate-process-empty";
    };
    const skipped = suppression();
    if (skipped) {
      recordShuttleMetric("collection.frame", { cacheHits: 1 });
      return finish("duplicate", skipped);
    }
    if (pending) return pending.then(result => {
      const blocked = writeBlock();
      if (blocked) return finish(blocked);
      if (result !== "saved" && result !== "duplicate") return finish(result);
      const skipped = suppression();
      if (skipped) return finish("duplicate", skipped);
      return savePilotSample(rows, receipt, writeBlock, undefined, expectedRevision);
    }, fail);
    const operation = save();
    pending = operation;
    try { return await operation; } finally { if (pending === operation) pending = undefined; }
  }
  return save();
}

async function saveFrame(rows: PilotObservation[], receipt: number, writeBlock: WriteBlock, field?: Field, expectedRevision?: number) {
  const db = getFirestore(), expires_at = admin.firestore.Timestamp.fromMillis(receipt + 30 * 86400_000);
  const receipts = db.collection("shuttle_pilot_receipts"), sample = receipts.doc(String(receipt));
  const latest = db.collection("shuttle_eta").doc("current");
  const model = db.collection("shuttle_eta").doc("model");
  let committed: StoredState | undefined, readback: StoredState | undefined;
  let saved: SavedReceipt | undefined, emptyReadGate = -Infinity;
  let receiptWrites = 0, stateWrites = 0, modelWrites = 0;
  let outcome = "saved";
  const finish = (result: string, decision = result) => { outcome = decision; return result; };
  const empty = rows.length === 0;
  const result = await db.runTransaction(async transaction => {
    committed = undefined; readback = undefined; saved = undefined; emptyReadGate = -Infinity;
    receiptWrites = 0; stateWrites = 0; modelWrites = 0; outcome = "saved";
    recordShuttleMetric("collection.transaction", { attempts: 1 });
    if (expectedRevision !== undefined) {
      recordShuttleMetric("collection.transaction", { reads: 1 });
      // A publication racing this transaction forces Firestore to retry the read.
      const active = await transaction.get(activePublicDataReference(db));
      if (active.data()?.revision !== expectedRevision) return finish("schedule-changed");
    }
    recordShuttleMetric("collection.transaction", { reads: 1 });
    const current = await transaction.get(latest);
    const stored = current.data() as (StoredState & { schemaVersion?: number }) | undefined;
    if (stored && Number.isSafeInteger(stored.receivedAt)) saved = { at: stored.receivedAt, empty: stored.lastFrameEmpty === true };
    if (stored?.schemaVersion === 3 && Array.isArray(stored.runs)) readback = stored;
    const blocked = writeBlock();
    if (blocked) return finish(blocked);
    const interval = !field ? intervalSuppression(receipt, empty, saved) : undefined;
    if (interval) return finish("duplicate", `duplicate-transaction-${interval}`);
    if (!field && empty && saved?.empty) {
      // Throttle repeated reads for empty frames while accepting vehicles as soon as they return.
      emptyReadGate = receipt + SAVE_INTERVAL_MS;
      return finish("duplicate", "duplicate-transaction-empty");
    }
    recordShuttleMetric("collection.transaction", { reads: 1 });
    const existing = await transaction.get(sample);
    if (existing.exists && !field) {
      const existingRows: unknown = existing.data()?.rows;
      saved = { at: receipt, empty: Array.isArray(existingRows) && existingRows.length === 0 };
      return finish("duplicate", "duplicate-existing");
    }
    let currentData = stored?.schemaVersion === 3 ? stored : undefined;
    if (!currentData) {
      recordShuttleMetric("collection.transaction", { reads: 1 });
      currentData = { receivedAt: receipt, runs: [], pending: [], learned: [], profiles: (await transaction.get(model)).data()?.profiles ?? {} };
    }
    let oldCursors = currentData.cursors;
    if (!Array.isArray(oldCursors)) {
      const refs = rows.map(row => db.collection("shuttle_pilot_state").doc(row.vehicleKey));
      recordShuttleMetric("collection.transaction", { reads: refs.length });
      const previous = refs.length ? await transaction.getAll(...refs) : [];
      oldCursors = previous.map(doc => doc.data() as Cursor).filter(Boolean);
    }
    const derived = rows.map(row => advancePilotObservation(oldCursors.find(cursor => cursor.vehicleKey === row.vehicleKey), row));
    let fieldRecord;
    let fieldEvent: PilotEvent | undefined;
    if (field) {
      const index = rows.findIndex(row => row.vehicleKey === field.vehicleKey);
      if (index < 0) return finish("delayed");
      const state = derived[index].state;
      if (state.routeId !== rows[index].routeId || state.status !== rows[index].status || state.pattern !== rows[index].pattern ||
        state.planKey !== rows[index].planKey || field.observedAt < state.firstObservedAt - 5_000) return finish("delayed");
      const key = createHash("sha256").update(`${state.runId}:${field.visitId}:${field.event}`).digest("hex");
      fieldRecord = receipts.doc(`field-${key}`);
      recordShuttleMetric("collection.transaction", { reads: 1 });
      if ((await transaction.get(fieldRecord)).exists) return finish("duplicate", "duplicate-field");
      fieldEvent = {
        vehicleKey: state.vehicleKey, runId: state.runId, routeId: state.routeId, status: state.status, pattern: state.pattern,
        ...(state.planKey && { planKey: state.planKey }),
        visitId: field.visitId, event: field.event, observedAt: field.observedAt,
        windowStart: null, windowEnd: field.observedAt, method: "field-observer", validation: "reported",
        measuredAt: field.observedAt, measurementSource: "field-observer",
      };
    }
    const finalBlock = writeBlock();
    if (finalBlock) return finish(finalBlock);
    const common = { schemaVersion: 2, serviceDate: etaServiceDate(receipt), receivedAt: receipt, recordedAt: Date.now(), measuredAt: receipt, measurementSource: "receiver", expires_at };
    if (!existing.exists) {
      transaction.create(sample, { ...common, observedAt: receipt,
        rows: rows.map((row, index) => ({ ...row, sourceMeasuredAt: row.measurementSource === "source" ? row.measuredAt : null,
          runId: derived[index].advanced ? derived[index].state.runId : null,
          runOriginObserved: derived[index].advanced && derived[index].state.originObserved,
          advanced: derived[index].advanced, stopCatalog: "registered-places-20261030" })),
        events: derived.flatMap(value => value.events),
      });
      receiptWrites++;
    }
    if (fieldRecord && fieldEvent) {
      transaction.create(fieldRecord, { ...common, observedAt: fieldEvent.observedAt, rows: [], events: [fieldEvent],
        measurementSource: "field-observer", measuredAt: fieldEvent.observedAt, recordedAt: Date.now() });
      receiptWrites++;
    }
    const learningReceipt = Math.max(receipt, currentData.receivedAt);
    const points = receipt < currentData.receivedAt ? currentData.runs.map(run => ({ ...run, advanced: false })) :
      rows.map((row, index) => ({ ...row, runId: derived[index].state.runId, advanced: derived[index].advanced }));
    const learning = advanceShuttleLearning(currentData, points,
      [...(!existing.exists ? derived.flatMap(value => value.events) : []), ...(fieldEvent ? [fieldEvent] : [])], learningReceipt);
    if (!stored?.receivedAt || receipt >= stored.receivedAt || fieldEvent) {
      const cursors = new Map(oldCursors.map(cursor => [cursor.vehicleKey, cursor]));
      derived.forEach(value => { if (value.advanced) cursors.set(value.state.vehicleKey, value.state); });
      committed = { ...learning,
        revision: (stored?.revision ?? 0) + 1,
        cursors: [...cursors.values()].filter(cursor => learningReceipt - cursor.observedAt <= 120_000).sort((a, b) => b.observedAt - a.observedAt).slice(0, 100),
        lastFrameEmpty: receipt >= currentData.receivedAt ? rows.length === 0 : stored?.lastFrameEmpty ?? false,
      };
      saved = { at: committed.receivedAt, empty: committed.lastFrameEmpty === true };
      transaction.set(latest, { ...committed, schemaVersion: 3, expires_at: admin.firestore.Timestamp.fromMillis(learningReceipt + 30 * 86400_000) });
      stateWrites++;
      if (JSON.stringify(currentData.profiles) !== JSON.stringify(learning.profiles)) {
        transaction.set(model, { profiles: learning.profiles, updatedAt: learningReceipt, schemaVersion: 1 });
        modelWrites++;
      }
    }
    return finish("saved");
  });
  if (committed) publishShuttleState(committed);
  else if (readback) publishShuttleState(readback);
  if (result === "saved" || result === "duplicate") {
    if (saved && (!lastSavedReceipt || saved.at > lastSavedReceipt.at || (saved.at === lastSavedReceipt.at && !saved.empty))) {
      lastSavedReceipt = saved;
    }
    if (committed?.lastFrameEmpty === false && committed.receivedAt === lastSavedReceipt?.at) nextEmptyReadAt = -Infinity;
    else nextEmptyReadAt = Math.max(nextEmptyReadAt, emptyReadGate);
  }
  // Only the final successful transaction attempt reports confirmed writes.
  recordShuttleMetric("collection.transaction", { writes: receiptWrites + stateWrites + modelWrites });
  return reportStoreDecision(rows.length, field, result, outcome, receiptWrites, stateWrites, modelWrites);
}
