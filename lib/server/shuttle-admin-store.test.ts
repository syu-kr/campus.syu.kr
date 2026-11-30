// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildPublicDataSnapshot } from "../../scripts/public-data-snapshot";
import type { ShuttleAdminDraft } from "../../types/shuttle-admin";
import { publicDataPath } from "../public-data-snapshot";
import { buildShuttleAdminChange, restoreShuttleAdminChange, shuttleActiveDrafts } from "../shuttle-admin";
import { buildPublicDataSnapshotFromActive, type ActivePublicData, type PublicDataStore, uploadPublicSnapshot } from "./public-data-storage";
import { deleteShuttleDraft, enqueueShuttleRequest, getShuttleAdminActive, getShuttleDraft, getShuttleHistory, getShuttleRequestByKey, processShuttlePublication, resolveUnreceivedShuttleRequest, retryShuttleRequest, saveShuttleDraft, shuttleScheduleVersion, withdrawShuttleRequest } from "./shuttle-admin-store";

vi.mock("firebase-admin/firestore", () => ({ getFirestore: () => database }));
vi.mock("../firebaseAdmin", () => ({ initializeFirebaseAdmin: vi.fn() }));
vi.mock("./public-data-storage", async importOriginal => ({ ...await importOriginal<typeof import("./public-data-storage")>(), firebasePublicDataStore: () => store }));

type Document = Record<string, unknown>;
const documents = new Map<string, Document>();
const objects = new Map<string, Buffer>();
const pointer = "site_public_data/current";
const requestPath = (id: string) => `shuttle_admin_requests/${id}`;
const historyPath = (id: string) => `shuttle_admin_history/${id}`;
const database = {
  collection(name: string) {
    return { doc(id: string) {
      const path = `${name}/${id}`;
      return { path, async get() { return { data: () => structuredClone(documents.get(path)) }; } };
    } };
  },
  async runTransaction<T>(fn: (tx: {
    get: (ref: { get: () => Promise<{ data: () => Document | undefined }> }) => Promise<{ data: () => Document | undefined }>;
    create: (ref: { path: string }, document: Document) => void;
    update: (ref: { path: string }, document: Document) => void;
    set: (ref: { path: string }, document: Document) => void;
  }) => Promise<T>) {
    const changes: (() => void)[] = [];
    const result = await fn({
      get: ref => ref.get(),
      create(ref, document) { changes.push(() => { if (documents.has(ref.path)) throw new Error("Document exists"); documents.set(ref.path, structuredClone(document)); }); },
      update(ref, document) { changes.push(() => { if (!documents.has(ref.path)) throw new Error("Missing document"); documents.set(ref.path, { ...documents.get(ref.path), ...structuredClone(document) }); }); },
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
    const unavailable = (await getShuttleHistory(receipt.id, true))!;
    expect(restoreShuttleAdminChange(base, unavailable, now, true).issues).toContainEqual(expect.objectContaining({ code: "RESTORE_SCOPE_UNAVAILABLE" }));
    objects.delete(publicDataPath(stored.previousSnapshotVersion as string, "manifest.json"));
    await expect(getShuttleHistory(receipt.id, true)).rejects.toMatchObject({ code: "RESTORE_SCOPE_UNAVAILABLE", status: 409 });
  });
});
