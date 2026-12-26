// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildPublicDataSnapshot } from "../../scripts/public-data-snapshot";
import type { ShuttleAdminDraft } from "../../types/shuttle-admin";
import { publicDataPath } from "../public-data-snapshot";
import { buildShuttleAdminChange, restoreShuttleAdminChange, shuttleActiveDrafts } from "../shuttle-admin";
import { buildPublicDataSnapshotFromActive, type ActivePublicData, type PublicDataStore, uploadPublicSnapshot } from "./public-data-storage";
import { deleteShuttleDraft, enqueueShuttleRequest, getLatestShuttlePublicationTime, getShuttleAdminActive, getShuttleDraft, getShuttleHistory, getShuttleRequestByKey, listShuttleAdminHistoryForRequests, listShuttleAdminPage, listShuttleAdminTrackedRequests, processShuttlePublication, recheckShuttlePublication, resolveUnreceivedShuttleRequest, retryShuttleRequest, saveShuttleDraft, shuttleScheduleVersion, withdrawShuttleRequest } from "./shuttle-admin-store";
import { processShuttlePublicationDispatch, reconcileShuttlePublicationDispatches, SHUTTLE_PUBLICATION_OUTBOX } from "./shuttle-publication-dispatch";

vi.mock("firebase-admin/firestore", () => ({
  getFirestore: () => database, FieldPath: { documentId: () => "__name__" }, FieldValue: { delete: () => deletedField },
}));
vi.mock("../firebaseAdmin", () => ({ initializeFirebaseAdmin: vi.fn() }));
vi.mock("./public-data-storage", async importOriginal => ({ ...await importOriginal<typeof import("./public-data-storage")>(), firebasePublicDataStore: () => store }));

type Document = Record<string, unknown>;
const documents = new Map<string, Document>();
const objects = new Map<string, Buffer>();
const pointer = "site_public_data/current";
const deletedField = "__delete_test_field__";
const requestPath = (id: string) => `shuttle_admin_requests/${id}`;
const historyPath = (id: string) => `shuttle_admin_history/${id}`;
const outboxPath = (id: string) => `${SHUTTLE_PUBLICATION_OUTBOX}/${id}`;

function snapshotOf(path: string) {
  const payload = structuredClone(documents.get(path));
  return { id: path.split("/").at(-1)!, exists: !!payload, data: () => payload, get: (field: string) => payload?.[field] };
}

type QueryOptions = {
  order?: { field: string; direction: "asc" | "desc" }[];
  filter?: { field: string; accepts: (value: unknown) => boolean };
  count?: number;
  start?: string[];
};
type MockQuery = {
  doc: (id: string) => { path: string; get: () => Promise<ReturnType<typeof snapshotOf>> };
  select: (...fields: string[]) => MockQuery;
  orderBy: (field: string, direction: "asc" | "desc") => MockQuery;
  where: (field: string, op: "==" | "in" | "<=", value: string | string[] | number) => MockQuery;
  startAfter: (...keys: string[]) => MockQuery;
  limit: (count: number) => MockQuery;
  get: () => Promise<{ docs: ReturnType<typeof snapshotOf>[]; size: number }>;
};

function mockGetAll(...refs: ({ path: string } | { fieldMask: string[] })[]) {
  return Promise.resolve(refs.flatMap(ref => "path" in ref ? [snapshotOf(ref.path)] : []));
}

function mockQuery(collection: string, options: QueryOptions = {}): MockQuery {
  const order = options.order ?? [];
  const value = (document: ReturnType<typeof snapshotOf>, field: string) => field === "__name__" ? document.id : document.get(field);
  const tuple = (document: ReturnType<typeof snapshotOf>) => order.map(entry => String(value(document, entry.field)));
  const compare = (a: string[], b: string[]) => order.reduce((result, entry, index) =>
    result || a[index].localeCompare(b[index]) * (entry.direction === "desc" ? -1 : 1), 0);
  return {
    doc(id) {
      const path = `${collection}/${id}`;
      return { path, async get() { return snapshotOf(path); } };
    },
    select: () => mockQuery(collection, options),
    orderBy: (field, direction) => mockQuery(collection, { ...options, order: [...order, { field, direction }] }),
    where: (field, op, entry) => mockQuery(collection, { ...options, filter: {
      field, accepts: value => {
        if (op === "in") return (entry as string[]).some(candidate => candidate === value);
        if (op === "<=") return typeof value === "number" && typeof entry === "number" && value <= entry;
        return entry === value;
      },
    } }),
    startAfter: (...keys) => mockQuery(collection, { ...options, start: keys }),
    limit: count => mockQuery(collection, { ...options, count }),
    async get() {
      const docs = [...documents.keys()].filter(path => path.startsWith(`${collection}/`)).map(snapshotOf)
        .filter(document => order.every(entry => value(document, entry.field) !== undefined))
        .filter(document => !options.filter || options.filter.accepts(document.get(options.filter.field)))
        .filter(document => !options.start || compare(tuple(document), options.start) > 0)
        .sort((a, b) => compare(tuple(a), tuple(b)) || a.id.localeCompare(b.id));
      const page = docs.slice(0, options.count);
      return { docs: page, size: page.length };
    },
  };
}

const database = {
  collection: mockQuery,
  getAll: mockGetAll,
  async runTransaction<T>(fn: (tx: {
    get: (ref: { get: () => Promise<{ data: () => Document | undefined }> }) => Promise<{ data: () => Document | undefined }>;
    getAll: typeof mockGetAll;
    create: (ref: { path: string }, document: Document) => void;
    update: (ref: { path: string }, document: Document) => void;
    set: (ref: { path: string }, document: Document) => void;
  }) => Promise<T>) {
    const changes: (() => void)[] = [];
    const result = await fn({
      get: ref => ref.get(),
      getAll: mockGetAll,
      create(ref, document) { changes.push(() => { if (documents.has(ref.path)) throw new Error("Document exists"); documents.set(ref.path, structuredClone(document)); }); },
      update(ref, document) {
        changes.push(() => {
          if (!documents.has(ref.path)) throw new Error("Missing document");
          const merged = { ...documents.get(ref.path), ...structuredClone(document) };
          for (const [field, value] of Object.entries(document)) if (value === deletedField) delete merged[field];
          documents.set(ref.path, merged);
        });
      },
      set(ref, document) { changes.push(() => { documents.set(ref.path, structuredClone(document)); }); },
    });
    for (const commit of changes) commit();
    return result;
  },
};
const store: PublicDataStore = {
  async readActive() { return structuredClone(documents.get(pointer)) as ActivePublicData | undefined ?? null; },
  async readObject(key) { const payload = objects.get(key); if (!payload) throw new Error("Missing test object"); return payload; },
  async createObject(key, bytes) { objects.set(key, bytes); },
  async compareAndSet() { throw new Error("Shuttle activation must commit with request and audit in one transaction"); },
};

let snapshot: Awaited<ReturnType<typeof buildPublicDataSnapshot>>;
beforeAll(async () => { snapshot = await buildPublicDataSnapshot("public", "base"); });
beforeEach(async () => {
  documents.clear();
  objects.clear();
  documents.set(pointer, { revision: 1, manifest: snapshot.manifest });
  await uploadPublicSnapshot(store, snapshot.manifest, snapshot.payloads);
  vi.stubEnv("PUBLIC_DATA_BACKEND", "firebase");
  vi.stubEnv("SHUTTLE_ADMIN_PUBLISH_ENABLED", "1");
  vi.stubEnv("SHUTTLE_ADMIN_DISPATCH_ENABLED", "0");
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); vi.restoreAllMocks(); });

async function publication() {
  const base = await getShuttleAdminActive();
  const first = base.calendar.specialPeriods[0];
  const calendar = { ...base.calendar, specialPeriods: [{ ...first, name: `${first.name} (정정)` }, ...base.calendar.specialPeriods.slice(1)] };
  return {
    uid: "admin", idempotencyKey: "key", fingerprint: "approved", kind: "publish" as const, reason: "학교 확인",
    expectedScheduleVersion: base.scheduleVersion, expectedOwnershipRevision: base.ownershipRevision,
    candidate: { buses: base.buses, calendar, specialIds: [first.id], regularRouteIds: [], dates: [], affectedRoutes: ["shuttle-0"] },
  };
}

describe("shuttle publication delivery", () => {
  it("warns only for queued requests at ten minutes and restarts the clock on retry", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const receipt = await enqueueShuttleRequest(await publication());
    const start = Date.parse(receipt.createdAt);
    const path = requestPath(receipt.id);
    const read = async () => (await listShuttleAdminTrackedRequests([receipt.id]))[0];
    vi.setSystemTime(start + 599_999);
    expect((await read()).queueDelayed).toBeUndefined();
    vi.setSystemTime(start + 600_000);
    expect((await read()).queueDelayed).toBe(true);
    expect((await read()).dispatchRetryable).toBeUndefined();
    documents.set(path, { ...documents.get(path), state: "failed" });
    expect((await read()).queueDelayed).toBeUndefined();
    const retried = await retryShuttleRequest({ id: receipt.id, uid: "admin" });
    expect(retried.queueDelayed).toBeUndefined();
    expect((await read()).queueDelayed).toBeUndefined();
    vi.setSystemTime(start + 1_200_000);
    expect((await read()).queueDelayed).toBe(true);
    documents.set(path, { ...documents.get(path), state: "processing" });
    expect((await read()).queueDelayed).toBeUndefined();
  });

  it("stores one small outbox per approved request or retry and invalidates older delivery generations", async () => {
    vi.stubEnv("SHUTTLE_ADMIN_DISPATCH_ENABLED", "1");
    const input = await publication();
    const receipt = await enqueueShuttleRequest(input);
    const first = `${receipt.id}-1`, second = `${receipt.id}-2`;
    expect(await enqueueShuttleRequest(input)).toEqual(receipt);
    expect(documents.get(outboxPath(first))).toEqual({
      requestId: receipt.id, sequence: 1, createdAt: Date.parse(receipt.createdAt), dueAt: Date.parse(receipt.createdAt), attempts: 0, status: "pending",
    });
    const request = documents.get(requestPath(receipt.id));
    documents.set(requestPath(receipt.id), { ...request, state: "failed" });
    expect(await retryShuttleRequest({ id: receipt.id, uid: "admin" })).toMatchObject({ state: "queued" });
    expect(documents.get(requestPath(receipt.id))).toMatchObject({ dispatchSequence: 2 });
    expect(documents.get(outboxPath(second))).toMatchObject({ requestId: receipt.id, sequence: 2 });
    const dispatch = vi.fn(async () => ({ runId: 42 }));
    expect(await processShuttlePublicationDispatch(first, dispatch)).toEqual({ state: "done" });
    expect(dispatch).not.toHaveBeenCalled();
    expect(await processShuttlePublicationDispatch(second, dispatch)).toMatchObject({ state: "accepted", runId: 42, attempts: 1 });
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(receipt.id);
  });

  it("serializes duplicate events, backs off failures and reconciles unclaimed workflow runs", async () => {
    vi.stubEnv("SHUTTLE_ADMIN_DISPATCH_ENABLED", "1");
    vi.useFakeTimers({ toFake: ["Date"] });
    const receipt = await enqueueShuttleRequest(await publication());
    const id = `${receipt.id}-1`;
    let failAttempt!: (error: Error) => void;
    const firstAttempt = new Promise<{ runId?: number }>((_, reject) => { failAttempt = reject; });
    let signalStarted!: () => void;
    const started = new Promise<void>(resolve => { signalStarted = resolve; });
    const dispatch = vi.fn(async () => {
      signalStarted();
      return firstAttempt;
    });
    const inFlight = processShuttlePublicationDispatch(id, dispatch);
    await started;
    expect(await processShuttlePublicationDispatch(id, dispatch)).toEqual({ state: "waiting" });
    failAttempt(new Error("GitHub timeout"));
    expect(await inFlight).toMatchObject({ state: "retry", attempts: 1 });
    expect(await reconcileShuttlePublicationDispatches(dispatch)).toMatchObject({ scanned: 0 });
    vi.setSystemTime(Date.now() + 15_001);
    dispatch.mockResolvedValue({ runId: 52 });
    expect(await reconcileShuttlePublicationDispatches(dispatch)).toMatchObject({
      scanned: 1, results: [{ state: "accepted", runId: 52, attempts: 2 }], failed: 0,
    });
    expect(await processShuttlePublicationDispatch(id, dispatch)).toMatchObject({ state: "waiting" });
    vi.setSystemTime(Date.now() + 12 * 60_000 + 1);
    dispatch.mockResolvedValue({ runId: 53 });
    expect(await reconcileShuttlePublicationDispatches(dispatch)).toMatchObject({
      scanned: 1, results: [{ state: "accepted", runId: 53, attempts: 3 }], failed: 0,
    });
    documents.set(requestPath(receipt.id), { ...documents.get(requestPath(receipt.id)), state: "published" });
    vi.setSystemTime(Date.now() + 12 * 60_000 + 1);
    expect(await reconcileShuttlePublicationDispatches(dispatch)).toMatchObject({ scanned: 1, results: [{ state: "done" }] });
    expect(dispatch).toHaveBeenCalledTimes(3);
    expect(documents.get(outboxPath(id))).not.toHaveProperty("dueAt");
  });

  it("caps automatic workflow attempts and retains the request for the existing fallback worker", async () => {
    vi.stubEnv("SHUTTLE_ADMIN_DISPATCH_ENABLED", "1");
    vi.useFakeTimers({ toFake: ["Date"] });
    const receipt = await enqueueShuttleRequest(await publication());
    const id = `${receipt.id}-1`;
    const dispatch = vi.fn(async () => { throw new Error("GitHub unavailable"); });
    for (let attempt = 1; attempt <= 6; attempt++) {
      expect(await processShuttlePublicationDispatch(id, dispatch)).toMatchObject({ state: attempt === 6 ? "exhausted" : "retry", attempts: attempt });
      vi.setSystemTime(Date.now() + 5 * 60_000);
    }
    expect(await processShuttlePublicationDispatch(id, dispatch)).toEqual({ state: "exhausted" });
    expect(dispatch).toHaveBeenCalledTimes(6);
    expect(documents.get(requestPath(receipt.id))).toMatchObject({ state: "queued" });
  });

  it.each(["queued", "withdrawn", "retried"])("checks the original queue at ten minutes after early exhaustion (%s)", async state => {
    vi.stubEnv("SHUTTLE_ADMIN_DISPATCH_ENABLED", "1");
    vi.useFakeTimers({ toFake: ["Date"] });
    const receipt = await enqueueShuttleRequest(await publication());
    const id = `${receipt.id}-1`;
    const dispatch = vi.fn(async () => { throw new Error("GitHub unavailable"); });
    const start = Date.now();
    for (const seconds of [0, 50, 111, 172, 293, 534]) {
      vi.setSystemTime(start + seconds * 1000);
      await processShuttlePublicationDispatch(id, dispatch);
    }
    expect(documents.get(outboxPath(id))).toMatchObject({ status: "exhausted", dueAt: start + 600_000 });
    if (state === "withdrawn") await withdrawShuttleRequest({ id: receipt.id, uid: "admin" });
    if (state === "retried") documents.set(requestPath(receipt.id), { ...documents.get(requestPath(receipt.id)), dispatchSequence: 2 });
    vi.setSystemTime(start + 599_999);
    expect(await reconcileShuttlePublicationDispatches(dispatch)).toMatchObject({ scanned: 0 });
    vi.setSystemTime(start + 600_000);
    expect((await reconcileShuttlePublicationDispatches(dispatch)).results).toEqual([
      { state: "exhausted", queueWaitMs: state === "queued" ? 600_000 : undefined },
    ]);
    expect(await reconcileShuttlePublicationDispatches(dispatch)).toMatchObject({ scanned: 0 });
    expect(dispatch).toHaveBeenCalledTimes(6);
  });
});

describe("admin shuttle publication persistence", () => {
  it("returns the same request after a lost receipt and active revision change and rejects a changed payload", async () => {
    const input = await publication();
    const receipt = await enqueueShuttleRequest(input);
    const active = (await store.readActive())!;
    documents.set(pointer, { ...active, revision: 2, shuttleOwnership: { revision: 1, specialIds: [], regularRouteIds: [] } });
    expect(await enqueueShuttleRequest(input)).toEqual(receipt);
    expect(await getShuttleRequestByKey(input.uid, input.idempotencyKey)).toEqual(receipt);
    expect(await getShuttleRequestByKey("other-admin", input.idempotencyKey)).toBeNull();
    expect(receipt).not.toHaveProperty("candidate");
    expect(receipt).not.toHaveProperty("routeDates");
    await expect(enqueueShuttleRequest({ ...input, fingerprint: "modified" })).rejects.toMatchObject({ code: "REQUEST_KEY_CONFLICT" });
    await expect(enqueueShuttleRequest({ ...input, idempotencyKey: "new-key" })).rejects.toMatchObject({ code: "SCHEDULE_CONFLICT" });
  });

  it("preserves exact noninterchangeable route/date pairs in request receipts", async () => {
    const input = await publication();
    const routeDates = [{ routeId: "shuttle-0", date: "2026-12-08" }, { routeId: "shuttle-1", date: "2026-12-09" }];
    const receipt = await enqueueShuttleRequest({ ...input, candidate: {
      ...input.candidate, routeDates, dates: routeDates.map(pair => pair.date), affectedRoutes: routeDates.map(pair => pair.routeId),
    } });
    expect(receipt.routeDates).toEqual(routeDates);
    expect(await getShuttleRequestByKey(input.uid, input.idempotencyKey)).toEqual(receipt);
    expect(documents.get(requestPath(receipt.id))?.candidate).not.toHaveProperty("routeDates");
  });

  it("does not reuse a deleted draft revision", async () => {
    const id = "notice";
    const draft = { id, kind: "special" } as ShuttleAdminDraft;
    const first = await saveShuttleDraft({ id, expectedRevision: 0, draft, uid: "admin" });
    await deleteShuttleDraft({ id, expectedRevision: first.revision, uid: "admin" });
    expect(await getShuttleDraft(id)).toBeUndefined();
    const next = await saveShuttleDraft({ id, expectedRevision: 0, draft, uid: "admin" });
    expect(next.revision).toBeGreaterThan(first.revision);
    await expect(saveShuttleDraft({ id, expectedRevision: first.revision, draft, uid: "admin" })).rejects.toMatchObject({ code: "DRAFT_CONFLICT" });
  });

  it("permanently closes an unreceived key without blocking a new key or another admin", async () => {
    const input = await publication();
    expect(await resolveUnreceivedShuttleRequest(input.uid, input.idempotencyKey)).toBeNull();
    await expect(enqueueShuttleRequest(input)).rejects.toMatchObject({ code: "REQUEST_KEY_CLOSED", status: 409 });
    expect(await resolveUnreceivedShuttleRequest(input.uid, input.idempotencyKey)).toBeNull();
    expect(await getShuttleRequestByKey(input.uid, input.idempotencyKey)).toBeNull();
    expect(await enqueueShuttleRequest({ ...input, idempotencyKey: "replacement" })).toMatchObject({ state: "queued" });
    expect(await enqueueShuttleRequest({ ...input, uid: "another-admin" })).toMatchObject({ state: "queued" });
  });

  it("reports an already accepted receipt without changing or withdrawing it", async () => {
    const input = await publication();
    const receipt = await enqueueShuttleRequest(input);
    expect(await resolveUnreceivedShuttleRequest(input.uid, input.idempotencyKey)).toEqual(receipt);
    expect(await enqueueShuttleRequest(input)).toEqual(receipt);
  });

  it("blocks a queued publication when only the holiday file changes to a confirmed closure", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-07T12:00:00+09:00"));
    const date = "2026-12-08";
    const before = await getShuttleAdminActive();
    const holidays = { ...before.holidays, lastSuccessAt: new Date().toISOString(), stale: false, holidays: [] };
    const initial = await buildPublicDataSnapshotFromActive(store, before.active, "holiday-before", new Map([
      ["public-holidays.json", Buffer.from(JSON.stringify(holidays))],
    ]));
    await uploadPublicSnapshot(store, initial.manifest, initial.payloads);
    documents.set(pointer, { revision: 2, manifest: initial.manifest });

    const input = await publication();
    const receipt = await enqueueShuttleRequest({ ...input, candidate: { ...input.candidate, dates: [date] } });
    const changed = await buildPublicDataSnapshotFromActive(store, { revision: 2, manifest: initial.manifest }, "holiday-after", new Map([
      ["public-holidays.json", Buffer.from(JSON.stringify({ ...holidays, holidays: [{ date, names: ["공휴일 검증"] }] }))],
    ]));
    await uploadPublicSnapshot(store, changed.manifest, changed.payloads);
    const newer = { revision: 3, manifest: changed.manifest };
    documents.set(pointer, newer);
    expect(shuttleScheduleVersion(newer)).toBe(input.expectedScheduleVersion);

    expect(await processShuttlePublication(receipt.id, async () => undefined)).toMatchObject({ state: "conflict", error: expect.stringContaining(date) });
    expect((await store.readActive())?.revision).toBe(3);
    expect(documents.has(historyPath(receipt.id))).toBe(false);
  });

  it("keeps the pointer intact after a partial upload and retries the same ID once", async () => {
    const input = await publication();
    const receipt = await enqueueShuttleRequest(input);
    const writer = store.createObject;
    let uploads = 0;
    vi.spyOn(store, "createObject").mockImplementation(async (key, bytes) => {
      if (++uploads === 4) throw new Error("Upload interrupted");
      return writer(key, bytes);
    });
    expect((await processShuttlePublication(receipt.id))?.state).toBe("failed");
    expect((await store.readActive())?.revision).toBe(1);
    expect(documents.has(historyPath(receipt.id))).toBe(false);
    expect((await retryShuttleRequest({ id: receipt.id, uid: "admin" })).state).toBe("queued");
    expect((await processShuttlePublication(receipt.id, async () => undefined))?.state).toBe("delayed");
    const active = (await store.readActive())!;
    expect(active.revision).toBe(2);
    expect(active.shuttleOwnership?.specialIds).toEqual(input.candidate.specialIds);
    expect(documents.get(requestPath(receipt.id))).toMatchObject({ activationRevision: 2, attempts: 2 });
    expect(documents.get(historyPath(receipt.id))).toMatchObject({ activationRevision: 2, verificationState: "delayed" });
    expect((await getShuttleHistory(receipt.id))?.previousCalendar.specialPeriods[0].name).not.toBe(input.candidate.calendar.specialPeriods[0].name);
    expect((await processShuttlePublication(receipt.id, async () => shuttleScheduleVersion(active)))?.state).toBe("published");
    expect((await retryShuttleRequest({ id: receipt.id, uid: "admin" })).state).toBe("published");
    await expect(withdrawShuttleRequest({ id: receipt.id, uid: "admin" })).rejects.toMatchObject({ code: "REQUEST_NOT_QUEUED" });
    expect((await store.readActive())?.revision).toBe(2);
  });

  it.each([false, true])("reports the current queue wait to the legacy worker (retried %s)", async retried => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const receipt = await enqueueShuttleRequest(await publication());
    const start = Date.now();
    if (retried) {
      vi.setSystemTime(start + 590_000);
      const path = requestPath(receipt.id);
      documents.set(path, { ...documents.get(path), state: "failed" });
      await retryShuttleRequest({ id: receipt.id, uid: "admin" });
    }
    vi.setSystemTime(start + 600_000);
    const onStage = vi.fn();
    await processShuttlePublication(receipt.id, async () => undefined, onStage);
    expect(onStage).toHaveBeenCalledWith("claimed", retried ? 10_000 : 600_000);
    expect(documents.has(outboxPath(`${receipt.id}-1`))).toBe(false);
  });

  it.each([1, 2, 0])("rechecks the public version after activation without reactivating (match on check %i)", async match => {
    const receipt = await enqueueShuttleRequest(await publication());
    const initial = await processShuttlePublication(receipt.id, async () => "old");
    expect(initial?.state).toBe("delayed");
    vi.useFakeTimers();
    const activatedAt = Date.now();
    const read = vi.fn(async () => "old");
    if (match === 2) read.mockResolvedValueOnce("old");
    if (match) read.mockResolvedValueOnce(initial!.scheduleVersion!);
    const result = recheckShuttlePublication(receipt.id, activatedAt, read);
    await vi.advanceTimersByTimeAsync(30_999);
    expect(read).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(74_000);
    expect((await result)?.state).toBe(match ? "published" : "delayed");
    expect(read).toHaveBeenCalledTimes(match === 1 ? 1 : 2);
    expect(documents.get(requestPath(receipt.id))).toMatchObject({ activationRevision: 2, attempts: 1 });
    expect(documents.get(pointer)?.revision).toBe(2);
  });

  it("keeps a withdrawn queued request inert when the worker later receives its ID", async () => {
    const input = await publication();
    const receipt = await enqueueShuttleRequest(input);
    const action = { id: receipt.id, uid: "admin" };
    expect((await withdrawShuttleRequest(action)).state).toBe("withdrawn");
    expect((await withdrawShuttleRequest(action)).state).toBe("withdrawn");
    expect((await processShuttlePublication(receipt.id))?.state).toBe("withdrawn");
    expect((await enqueueShuttleRequest(input)).state).toBe("withdrawn");
    expect((await store.readActive())?.revision).toBe(1);
    expect(documents.has(historyPath(receipt.id))).toBe(false);
  });

  it("recovers an expired worker lease and reuses the active snapshot for an ownership-only change", async () => {
    const input = await publication();
    const base = await getShuttleAdminActive();
    const receipt = await enqueueShuttleRequest({ ...input, candidate: { ...input.candidate, calendar: base.calendar } });
    const path = requestPath(receipt.id);
    const stopped = { ...documents.get(path), state: "processing", attempts: 1, lease: { token: "older-worker", expiresAt: Date.now() + 60_000 } };
    documents.set(path, stopped);
    expect((await processShuttlePublication(receipt.id))?.state).toBe("processing");
    expect((await store.readActive())?.revision).toBe(1);
    documents.set(path, { ...stopped, lease: { ...stopped.lease, expiresAt: Date.now() - 1 } });
    const objectsBefore = objects.size;
    expect((await processShuttlePublication(receipt.id, async () => base.scheduleVersion))?.state).toBe("published");
    const active = (await store.readActive())!;
    expect(active).toMatchObject({ revision: 2, manifest: { version: base.active.manifest.version }, shuttleOwnership: { revision: 1, specialIds: input.candidate.specialIds } });
    expect(documents.get(path)).toMatchObject({ activationRevision: 2, attempts: 2 });
    expect(objects.size).toBe(objectsBefore);
  });

  it.each([false, true])("rechecks an activated request after a later change to shuttle content=%s", async changesShuttle => {
    const receipt = await enqueueShuttleRequest(await publication());
    const result = await processShuttlePublication(receipt.id, async () => {
      const active = (await store.readActive())!;
      const files = active.manifest.files;
      const file = changesShuttle ? "shuttle-special-periods.json" : "phone-numbers.json";
      documents.set(pointer, { ...active, revision: 3, manifest: { ...active.manifest, files: { ...files, [file]: { ...files[file], sha256: "f".repeat(64) } } } });
      return shuttleScheduleVersion(active);
    });
    expect(result?.state).toBe(changesShuttle ? "superseded" : "published");
    expect((await store.readActive())?.revision).toBe(3);
  });

  it("rejects the entire request when a target day ends before the worker claims it", async () => {
    const input = await publication();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-08T14:59:59Z"));
    const receipt = await enqueueShuttleRequest({ ...input, candidate: { ...input.candidate, dates: ["2026-12-08", "2026-12-09"] } });
    vi.setSystemTime(new Date("2026-12-08T15:00:00Z"));
    expect(await processShuttlePublication(receipt.id)).toMatchObject({ state: "elapsed", error: expect.stringContaining("2026-12-08") });
    expect((await store.readActive())?.revision).toBe(1);
    expect(documents.has(historyPath(receipt.id))).toBe(false);
  });

  it("blocks a queued legacy profile whose public effect exceeds its reviewed interval", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T20:00:00+09:00"));
    const base = await getShuttleAdminActive();
    const scope = { routeId: "shuttle-1", origin: "campus", season: "semester", dayGroup: "mondayToThursday",
      startDate: "2026-12-07", endDate: "2026-12-09" } as const;
    const buses = base.buses.map(bus => bus.id === scope.routeId ? {
      ...bus, regularProfiles: [{ ...scope, id: "old-adoption", endDate: "2026-12-10", times: ["09:05"] }],
    } : bus);
    const receipt = await enqueueShuttleRequest({ ...await publication(), candidate: {
      buses, calendar: base.calendar, specialIds: [], dates: [], regularDates: [scope.startDate],
      regularRouteIds: [scope.routeId], affectedRoutes: [scope.routeId], regularScopes: [scope],
    } });
    expect(await processShuttlePublication(receipt.id)).toMatchObject({ state: "conflict" });
    expect((await store.readActive())?.revision).toBe(1);
    expect(documents.has(historyPath(receipt.id))).toBe(false);
    expect(objects.size).toBeGreaterThan(0);
    expect([...objects.keys()].every(path => path.includes(`/${snapshot.manifest.version}/`))).toBe(true);
  });

  it("rejects a queued restore whose remaining calendar days contain no matching weekday", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-08T11:00:00+09:00"));
    const base = await getShuttleAdminActive();
    const draft: ShuttleAdminDraft = { kind: "regular", id: "weekday-restore", name: "종료된 정규표",
      profiles: [{ id: "weekday-restore-profile", routeId: "shuttle-1", origin: "campus",
        season: "semester", dayGroup: "mondayToThursday", startDate: "2026-12-08", endDate: "2026-12-13", times: ["08:11"] }] };
    const amended = buildShuttleAdminChange(base, draft, new Date());
    expect(amended.issues).toEqual([]);
    const published = await enqueueShuttleRequest({ ...await publication(), candidate: amended.candidate });
    const readVersion = async () => shuttleScheduleVersion((await store.readActive())!);
    expect(await processShuttlePublication(published.id, readVersion)).toMatchObject({ state: "published" });
    const active = await getShuttleAdminActive();
    const history = await getShuttleHistory(published.id, true);
    if (!history) throw new Error("Missing publication history");

    vi.setSystemTime(new Date("2026-12-11T10:00:00+09:00"));
    const preview = restoreShuttleAdminChange(active, history, new Date(), true);
    expect(preview.issues).toContainEqual(expect.objectContaining({ code: "NO_MUTABLE_DATES" }));
    const staleScope = { ...history.regularScopes![0], startDate: "2026-12-11" };
    const staleBuses = active.buses.map(bus => bus.id === "shuttle-1" ? { ...bus, regularProfiles: bus.regularProfiles?.map(profile =>
      profile.id === "weekday-restore-profile" ? { ...profile, endDate: "2026-12-10" } : profile) } : bus);
    const queued = await enqueueShuttleRequest({ ...await publication(), kind: "restore", idempotencyKey: "weekday-restore",
      candidate: { ...preview.candidate, buses: staleBuses, regularScopes: [staleScope], regularDates: [staleScope.startDate],
        regularRouteIds: [staleScope.routeId], affectedRoutes: [staleScope.routeId] } });
    expect(await processShuttlePublication(queued.id, readVersion)).toMatchObject({ state: "conflict" });
    expect((await store.readActive())?.revision).toBe(active.active.revision);
    expect(documents.has(historyPath(queued.id))).toBe(false);
  });

  it("revalidates the reviewed regular date inside activation if KST midnight passes during upload", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const now = new Date("2026-12-08T23:59:59+09:00");
    vi.setSystemTime(now);
    const base = await getShuttleAdminActive();
    const draft = shuttleActiveDrafts(base.buses, base.calendar, now).find(item => item.id === "official-fall-2026-byeollae")!;
    if (draft.kind !== "regular") throw new Error("Missing regular timetable");
    const change = buildShuttleAdminChange(base, { ...draft, profiles: draft.profiles.map(profile =>
      profile.origin === "byeollae" && profile.dayGroup === "mondayToThursday"
        ? { ...profile, startDate: "2026-12-08", times: ["09:02"] } : profile),
    }, now);
    expect(change.issues).toEqual([]);
    const receipt = await enqueueShuttleRequest({ ...await publication(), candidate: change.candidate });
    const writer = store.createObject;
    const uploads = vi.spyOn(store, "createObject").mockImplementation(async (key, bytes) => {
      vi.setSystemTime(new Date("2026-12-09T00:00:00+09:00"));
      await writer(key, bytes);
    });
    expect(await processShuttlePublication(receipt.id)).toMatchObject({ state: "elapsed", error: expect.stringContaining("2026-12-08") });
    expect(uploads).toHaveBeenCalled();
    expect((await store.readActive())?.revision).toBe(1);
    expect(documents.has(historyPath(receipt.id))).toBe(false);
  });

  it("persists the exact regular scope and recovers older scopes only when both immutable schedules exist", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-08T15:01:00Z"));
    const now = new Date();
    const base = await getShuttleAdminActive();
    const draft = shuttleActiveDrafts(base.buses, base.calendar, now).find(item => item.id === "official-fall-2026-byeollae")!;
    if (draft.kind !== "regular") throw new Error("Missing regular timetable");
    const change = buildShuttleAdminChange(base, { ...draft, profiles: draft.profiles.map(profile =>
      profile.origin === "byeollae" && profile.dayGroup === "mondayToThursday"
        ? { ...profile, startDate: "2026-12-09", times: ["09:02"] } : profile),
    }, now);
    expect(change.issues).toEqual([]);
    const scope = [{ routeId: "shuttle-2", origin: "byeollae", season: "semester", dayGroup: "mondayToThursday", startDate: "2026-12-09", endDate: "2026-12-14" }];
    const receipt = await enqueueShuttleRequest({ ...await publication(), candidate: change.candidate });
    expect(receipt.regularScopes).toEqual(scope);
    expect((await processShuttlePublication(receipt.id, async () => undefined))?.state).toBe("delayed");
    const stored = documents.get(historyPath(receipt.id))!;
    expect((await getShuttleHistory(receipt.id, true))?.regularScopes).toEqual(scope);

    delete stored.regularScopes;
    expect((await getShuttleHistory(receipt.id))?.regularScopes).toBeUndefined();
    expect((await getShuttleHistory(receipt.id, true))?.regularScopes).toEqual(scope);
    objects.delete(publicDataPath(stored.snapshotVersion as string, "shuttle-bus-schedule.json"));
    await expect(getShuttleHistory(receipt.id, true)).rejects.toMatchObject({ code: "RESTORE_SOURCE_UNAVAILABLE", status: 409 });
    expect((await getShuttleHistory(receipt.id))?.previousCalendar).toEqual(base.calendar);
    objects.delete(publicDataPath(stored.previousSnapshotVersion as string, "manifest.json"));
    await expect(getShuttleHistory(receipt.id)).rejects.toMatchObject({ code: "RESTORE_SOURCE_UNAVAILABLE", status: 409 });
  });

  it("reports typed unavailability for a corrupt prior calendar without changing the active version", async () => {
    const receipt = await enqueueShuttleRequest(await publication());
    await processShuttlePublication(receipt.id, async () => undefined);
    const version = (await store.readActive())!.manifest.version;
    objects.set(publicDataPath(snapshot.manifest.version, "shuttle-special-periods.json"), Buffer.from("{}"));
    await expect(getShuttleHistory(receipt.id)).rejects.toMatchObject({ code: "RESTORE_SOURCE_UNAVAILABLE", status: 409 });
    expect((await store.readActive())!.manifest.version).toBe(version);
  });
});

const createdAt = "2026-12-01T03:00:00.000Z";
const specialScope = { dates: ["2026-12-08", "2026-12-09"], routeIds: ["shuttle-0", "shuttle-1"] };
const paired = [{ routeId: "shuttle-0", date: "2026-12-08" }, { routeId: "shuttle-1", date: "2026-12-09" }];

function placeRequest(id: string, state = "published", fields: Document = {}) {
  documents.set(requestPath(id), { id, state, kind: "publish", reason: "시험", actorUid: "admin", createdAt, ...specialScope, ...fields });
}

function placeHistory(id: string, requestId: string, fields: Document = {}) {
  documents.set(historyPath(id), { id, requestId, kind: "publish", reason: "시험", actorUid: "admin", createdAt, ...specialScope,
    previousScheduleVersion: "old", scheduleVersion: "current", snapshotVersion: "test", ...fields });
}

describe("paginated shuttle admin records", () => {
  it("looks up history by tracked request IDs across batches, including earlier document IDs", async () => {
    const ids = Array.from({ length: 29 }, (_, index) => `tracked-history-${index}`);
    for (const id of ids) {
      placeRequest(id, "superseded");
      placeHistory(`legacy-${id}`, id);
    }
    placeHistory("unrelated", "unrequested", { verificationState: "published" });
    const records = await listShuttleAdminHistoryForRequests([...ids, ids[0], "absent"]);
    expect(records).toHaveLength(ids.length);
    expect(records.map(record => record.requestId).sort()).toEqual([...ids].sort());
    expect(records.every(record => record.id === `legacy-${record.requestId}` && record.verificationState === "superseded")).toBe(true);
    await expect(listShuttleAdminHistoryForRequests([])).resolves.toEqual([]);
  });

  it("reads the latest activation time from shuttle audit history, independently of requests and snapshots", async () => {
    placeRequest("still-queued", "queued", { createdAt: "2026-12-04T03:00:00.000Z" });
    expect(await getLatestShuttlePublicationTime()).toBeUndefined();
    placeHistory("older", "old-request", { verificationState: "published" });
    placeHistory("recent", "new-request", { createdAt: "2026-12-03T03:00:00.000Z", verificationState: "verifying" });
    expect(await getLatestShuttlePublicationTime()).toBe("2026-12-03T03:00:00.000Z");
  });

  it("uses both sort keys and resumes after the last consumed matching row", async () => {
    const ids = Array.from({ length: 28 }, (_, index) => `draft-${index.toString().padStart(2, "0")}`);
    const descending = [...ids].reverse();
    for (const id of ids) documents.set(`shuttle_admin_drafts/${id}`, { id, revision: 1, updatedAt: createdAt, draft: { id, kind: "special", rows: [] } });
    documents.set("shuttle_admin_drafts/zz-deleted", { id: "zz-deleted", revision: 2, updatedAt: createdAt, deleted: true });
    const first = await listShuttleAdminPage({ section: "drafts" });
    expect(first.items.map(item => item.id)).toEqual(descending.slice(0, 25));
    expect(first.nextCursor).toBeTruthy();
    const next = await listShuttleAdminPage({ section: "drafts", cursor: first.nextCursor! });
    expect(next.items.map(item => item.id)).toEqual(descending.slice(25));
    expect(next.nextCursor).toBeNull();
    await expect(listShuttleAdminPage({ section: "drafts", routeId: "shuttle-0", cursor: first.nextCursor! })).rejects.toMatchObject({ status: 400, code: "INVALID_CURSOR" });
    await expect(listShuttleAdminPage({ section: "requests", cursor: first.nextCursor! })).rejects.toMatchObject({ status: 400, code: "INVALID_CURSOR" });
    await expect(listShuttleAdminPage({ section: "drafts", cursor: "%%%" })).rejects.toMatchObject({ status: 400, code: "INVALID_CURSOR" });
  });

  it("continues sparse pages and preserves precise pairs as well as legacy matching", async () => {
    for (let index = 0; index < 100; index++) placeRequest(`skip-${index.toString().padStart(3, "0")}`, "published", { routeDates: paired });
    placeRequest("bottom-legacy");
    placeRequest("bottom-exact", "published", { routeDates: [{ routeId: "shuttle-0", date: "2026-12-09" }] });
    placeRequest("bottom-regular", "published", { routeDates: [], regularScopes: [{ routeId: "shuttle-0", origin: "campus",
      season: "semester", dayGroup: "mondayToThursday", startDate: "2026-12-07", endDate: "2026-12-10" }] });
    const query = { section: "requests", routeId: "shuttle-0", date: "2026-12-09", publicationStatus: "published" } as const;
    const first = await listShuttleAdminPage(query);
    expect(first.items).toEqual([]);
    expect(first.nextCursor).toBeTruthy();
    const next = await listShuttleAdminPage({ ...query, cursor: first.nextCursor! });
    expect(next.items.map(item => item.id)).toEqual(["bottom-regular", "bottom-legacy", "bottom-exact"]);
    expect(next.nextCursor).toBeNull();
    await expect(listShuttleAdminPage({ ...query, date: "2026-12-08", cursor: first.nextCursor! })).rejects.toMatchObject({ code: "INVALID_CURSOR" });
  });

  it("uses the stored history state or the linked legacy request independently of any page", async () => {
    placeRequest("older-linked", "published", { createdAt: "2026-10-30T00:00:00.000Z" });
    placeRequest("another-linked", "published");
    placeHistory("legacy-history", "older-linked");
    placeHistory("verified-history", "another-linked", { verificationState: "delayed" });
    placeHistory("unresolved-history", "no-longer-present");
    const published = await listShuttleAdminPage({ section: "history", publicationStatus: "published" });
    expect(published.items).toMatchObject([{ id: "legacy-history", verificationState: "published" }]);
    const delayed = await listShuttleAdminPage({ section: "history", publicationStatus: "delayed" });
    expect(delayed.items).toMatchObject([{ id: "verified-history", verificationState: "delayed" }]);
    const all = await listShuttleAdminPage({ section: "history" });
    expect(all.items).toContainEqual(expect.objectContaining({ id: "unresolved-history" }));
    expect(all.items.find(item => item.id === "unresolved-history")).not.toHaveProperty("verificationState");
  });

  it("matches a Friday regular scope only on Friday across drafts, requests and history", async () => {
    const scope = { routeId: "shuttle-1", origin: "campus", season: "semester", dayGroup: "friday",
      startDate: "2026-12-07", endDate: "2026-12-11" } as const;
    const fields = { routeIds: [scope.routeId], dates: [scope.startDate], regularScopes: [scope] };
    const id = "friday-plan";
    documents.set(`shuttle_admin_drafts/${id}`, { id, revision: 1, updatedAt: createdAt,
      draft: { id, kind: "regular", profiles: [{ ...scope, id: "friday-row", times: ["09:00"] }] } });
    placeRequest(id, "published", { ...fields, routeDates: [] });
    placeHistory(id, id, fields);

    for (const section of ["drafts", "requests", "history"] as const) {
      const query = { section, routeId: scope.routeId };
      expect((await listShuttleAdminPage({ ...query, date: scope.startDate })).items).toEqual([]);
      expect((await listShuttleAdminPage({ ...query, date: scope.endDate })).items.map(item => item.id)).toEqual([id]);
      expect((await listShuttleAdminPage({ ...query, date: "2026-12-18" })).items).toEqual([]);
    }
  });

  it("tracks older unfinished requests, a bounded recent failure, and explicitly watched terminal IDs", async () => {
    const old = { createdAt: "2026-10-30T00:00:00.000Z" };
    for (let index = 0; index < 27; index++) placeRequest(`recent-${index.toString().padStart(2, "0")}`);
    for (const state of ["queued", "processing", "verifying", "delayed"]) placeRequest(`old-${state}`, state, old);
    placeRequest("z-recent-failed", "failed");
    placeRequest("old-failure", "failed", old);
    placeRequest("old-terminal", "superseded", old);
    const tracked = await listShuttleAdminTrackedRequests(["old-terminal", "old-queued", "old-terminal", "missing"]);
    expect(tracked.map(item => item.id)).toEqual(["z-recent-failed", "old-verifying", "old-terminal", "old-queued", "old-processing", "old-delayed"]);
    expect((await listShuttleAdminTrackedRequests(["old-failure"])).some(item => item.id === "old-failure")).toBe(true);
  });

  it("takes each state's newest ten by timestamp and then ID, including newer high document IDs", async () => {
    for (const state of ["queued", "processing", "verifying", "delayed"]) {
      for (let index = 0; index < 12; index++) placeRequest(`${state}-${String(index).padStart(2, "0")}`, state);
      placeRequest(`${state}-00`, state, { createdAt: "2026-12-02T03:00:00.000Z" });
    }
    const tracked = await listShuttleAdminTrackedRequests(["queued-01"]);
    for (const state of ["queued", "processing", "verifying", "delayed"]) {
      const expected = ["00", "11", "10", "09", "08", "07", "06", "05", "04", "03"];
      if (state === "queued") expected.push("01");
      expect(tracked.filter(item => item.state === state).map(item => item.id)).toEqual(expected.map(suffix => `${state}-${suffix}`));
    }
  });

  it("returns all 50 explicitly watched IDs independently of bounded active lookups", async () => {
    const watched = Array.from({ length: 51 }, (_, index) => `watched-${index.toString().padStart(2, "0")}`);
    for (const id of watched) placeRequest(id, "published");
    for (let index = 0; index < 12; index++) placeRequest(`queued-${index}`, "queued");

    const tracked = await listShuttleAdminTrackedRequests(watched);
    expect(tracked.filter(item => item.state === "queued")).toHaveLength(10);
    expect(tracked.filter(item => item.state === "published").map(item => item.id).sort()).toEqual(watched.slice(0, 50));
  });
});
