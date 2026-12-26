import { createHash, randomUUID } from "node:crypto";
import { FieldPath, FieldValue, getFirestore, type DocumentSnapshot, type Firestore, type Query, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import type { PublicHolidaySnapshot } from "../../types/public-holidays";
import type { ShuttleBusSchedule, ShuttleSpecialPeriods } from "../../types/transit";
import type { ShuttleAdminCandidate, ShuttleAdminDraft, ShuttleAdminHistory, ShuttleAdminHistoryState, ShuttleAdminRecordPage, ShuttleAdminRecordQuery, ShuttleAdminRecordScope, ShuttleAdminRequestKind, ShuttleAdminRequestState, ShuttleAdminRequestSummary, StoredShuttleDraft } from "../../types/shuttle-admin";
import { initializeFirebaseAdmin } from "../firebaseAdmin";
import { getKoreaDateTimeParts } from "../korea-time";
import { parsePublicHolidaySnapshot } from "../public-holidays";
import { recoverRegularRestoreScopes, validateCandidateDates, validateRegularPublication } from "../shuttle-admin";
import { matchesShuttleAdminDraft, matchesShuttleAdminRecord } from "../shuttle-admin-record-scope";
import type { PublicDataFile } from "../public-data-snapshot";
import { activePublicDataReference, buildPublicDataSnapshotFromActive, firebasePublicDataStore, parseActivePublicData, publicDataFirebaseEnabled, readPublicSnapshotFile, readStoredPublicManifest, uploadPublicSnapshot, verifyPublicSnapshot, type ActivePublicData, type PublicDataStore } from "./public-data-storage";
import { createShuttlePublicationOutbox, isExhaustedShuttleDispatchRetryable, SHUTTLE_PUBLICATION_REQUESTS, SHUTTLE_QUEUE_WARNING_MS, shuttlePublicationDispatchEnabled } from "./shuttle-publication-dispatch";
import { shuttleContentVersion as shuttleScheduleVersion } from "./shuttle-snapshot-version";

export { shuttleScheduleVersion };

const DRAFTS = "shuttle_admin_drafts";
const REQUESTS = SHUTTLE_PUBLICATION_REQUESTS;
const CLOSED_REQUEST_KEYS = "shuttle_admin_closed_request_keys";
const HISTORY = "shuttle_admin_history";
const PAGE_SIZE = 25;
const PAGE_SCAN_LIMIT = 100;
const LEGACY_LIST_LIMIT = 100;
const WATCHED_REQUEST_LIMIT = 50;
const TRACKED_REQUESTS_PER_STATE = 10;
const LEASE_MS = 15 * 60_000;
const BUS_FILE = "shuttle-bus-schedule.json";
const CALENDAR_FILE = "shuttle-special-periods.json";
const HOLIDAY_FILE = "public-holidays.json";
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

export class ShuttleAdminStoreError extends Error {
  constructor(message: string, readonly status: 400 | 404 | 409 | 503, readonly code: string) {
    super(message);
  }
}

type PublicationInput = {
  uid: string;
  idempotencyKey: string;
  fingerprint: string;
  kind: ShuttleAdminRequestKind;
  reason: string;
  expectedScheduleVersion: string;
  expectedOwnershipRevision: number;
  draft?: { id: string; revision: number };
  candidate: ShuttleAdminCandidate;
};

type StoredRequest = ShuttleAdminRequestSummary & Pick<PublicationInput, "fingerprint" | "expectedScheduleVersion" | "expectedOwnershipRevision" | "candidate"> & {
  draft?: PublicationInput["draft"];
  attempts: number;
  lease?: { token: string; expiresAt: number } | null;
  activationRevision?: number;
  dispatchSequence?: number;
  queuedAt?: number;
};

type StoredHistory = ShuttleAdminHistory & {
  previousSnapshotVersion: string;
  activationRevision: number;
  specialIds: string[];
  regularRouteIds: string[];
  regularScopes?: ShuttleAdminCandidate["regularScopes"];
};

type DraftDocument = StoredShuttleDraft | { id: string; revision: number; deleted: true };

function liveDraft(record: DraftDocument | undefined) {
  if (!record || "deleted" in record) return undefined;
  const { id, revision, draft, updatedAt } = record;
  return { id, revision, draft, updatedAt };
}

function db() {
  initializeFirebaseAdmin();
  return getFirestore();
}

export function shuttleAdminPublishingEnabled() {
  return publicDataFirebaseEnabled() && process.env.SHUTTLE_ADMIN_PUBLISH_ENABLED === "1";
}

function requirePublishing() {
  if (!shuttleAdminPublishingEnabled()) {
    throw new ShuttleAdminStoreError("셔틀 시간표 발행이 비활성화되어 있습니다.", 503, "PUBLISH_DISABLED");
  }
}

function requireActive(active: ActivePublicData | null) {
  if (!active) throw new ShuttleAdminStoreError("활성 셔틀 시간표를 확인할 수 없습니다.", 503, "SCHEDULE_UNAVAILABLE");
  return active;
}

async function readSchedule(store: PublicDataStore, active: ActivePublicData) {
  const [buses, calendar, rawHolidays] = await Promise.all([
    readPublicSnapshotFile<ShuttleBusSchedule[]>(store, active.manifest, BUS_FILE),
    readPublicSnapshotFile<ShuttleSpecialPeriods>(store, active.manifest, CALENDAR_FILE),
    readPublicSnapshotFile<PublicHolidaySnapshot>(store, active.manifest, HOLIDAY_FILE),
  ]);
  const health = active.manifest.sourceHealth[HOLIDAY_FILE];
  const holidays = { ...parsePublicHolidaySnapshot(rawHolidays), stale: health?.status === "stale" };
  return { active, buses, calendar, holidays, scheduleVersion: shuttleScheduleVersion(active), ownershipRevision: active.shuttleOwnership?.revision ?? 0 };
}

export async function getShuttleAdminActive() {
  const store = firebasePublicDataStore();
  return readSchedule(store, requireActive(await store.readActive()));
}

function recordScope({ dates, routeIds, routeDates, regularScopes }: ShuttleAdminRecordScope): ShuttleAdminRecordScope {
  return {
    dates, routeIds,
    ...(routeDates ? { routeDates } : {}),
    ...(regularScopes ? { regularScopes } : {}),
  };
}

type RequestSummaryFields = ShuttleAdminRequestSummary & { queuedAt?: number; candidate?: Pick<ShuttleAdminCandidate, "regularScopes"> };

function queueAge(request: RequestSummaryFields, now: number) {
  return Math.max(0, now - (request.queuedAt ?? Date.parse(request.createdAt)));
}

function requestSummary(request: RequestSummaryFields): ShuttleAdminRequestSummary {
  const { id, state, kind, reason, actorUid, createdAt, error, scheduleVersion } = request;
  return { id, state, kind, reason, actorUid, createdAt,
    ...recordScope({ ...request, regularScopes: request.candidate?.regularScopes ?? request.regularScopes }),
    ...(state === "queued" && queueAge(request, Date.now()) >= SHUTTLE_QUEUE_WARNING_MS ? { queueDelayed: true } : {}),
    ...(state === "queued" && request.dispatchRetryable && shuttlePublicationDispatchEnabled() ? { dispatchRetryable: true } : {}),
    ...(error ? { error } : {}), ...(scheduleVersion ? { scheduleVersion } : {}) };
}

function historySummary(entry: StoredHistory): ShuttleAdminHistory {
  const { id, requestId, kind, reason, actorUid, createdAt, previousScheduleVersion, scheduleVersion, snapshotVersion, verificationState } = entry;
  return { id, requestId, kind, reason, actorUid, createdAt, ...recordScope(entry),
    previousScheduleVersion, scheduleVersion, snapshotVersion, ...(verificationState ? { verificationState } : {}) };
}

const scopeFields = ["dates", "routeIds", "routeDates", "regularScopes"] as const;
const requestSummaryFields = ["id", "state", "kind", "reason", "actorUid", "createdAt", "queuedAt", "error", "scheduleVersion", "dispatchRetryable", ...scopeFields, "candidate.regularScopes"] as const;
const historyFields = ["id", "requestId", "kind", "reason", "actorUid", "createdAt", "previousScheduleVersion", "scheduleVersion", "snapshotVersion", "verificationState", ...scopeFields] as const;

export async function getLatestShuttlePublicationTime(): Promise<string | undefined> {
  const { docs } = await db().collection(HISTORY).select("createdAt").orderBy("createdAt", "desc").limit(1).get();
  const createdAt: unknown = docs[0]?.get("createdAt");
  return isIsoTimestamp(createdAt) ? createdAt : undefined;
}
const docId = /^[A-Za-z0-9_-]{1,128}$/;

export async function listShuttleAdmin() {
  const database = db();
  const [drafts, requests, history] = await Promise.all([
    database.collection(DRAFTS).orderBy("updatedAt", "desc").limit(LEGACY_LIST_LIMIT).get(),
    database.collection(REQUESTS).select(...requestSummaryFields).orderBy("createdAt", "desc").limit(LEGACY_LIST_LIMIT).get(),
    database.collection(HISTORY).select(...historyFields).orderBy("createdAt", "desc").limit(LEGACY_LIST_LIMIT).get(),
  ]);
  return {
    drafts: drafts.docs.flatMap(document => {
      const draft = liveDraft(document.data() as DraftDocument);
      return draft ? [draft] : [];
    }),
    requests: requests.docs.map(document => requestSummary(document.data() as RequestSummaryFields)),
    history: history.docs.map(document => historySummary(document.data() as StoredHistory)),
  };
}

type RecordCursor = [timestamp: string, id: string];

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}

function readRecordCursor(value: string | undefined, scope: string): RecordCursor | undefined {
  if (value === undefined) return;
  if (/^[A-Za-z0-9_-]{1,384}$/.test(value)) {
    try {
      const payload = Buffer.from(value, "base64url");
      const parsed: unknown = JSON.parse(payload.toString("utf8"));
      if (payload.toString("base64url") === value && Array.isArray(parsed) && parsed.length === 3 &&
        parsed[0] === scope && isIsoTimestamp(parsed[1]) && typeof parsed[2] === "string" && docId.test(parsed[2])) {
        return [parsed[1], parsed[2]];
      }
    } catch { /* Report a consistent validation error for invalid cursor payloads. */ }
  }
  throw new ShuttleAdminStoreError("이 목록에 사용할 수 없는 페이지 위치입니다. 첫 페이지부터 다시 조회해 주세요.", 400, "INVALID_CURSOR");
}

async function scanRecordPage<T>(source: Query, query: ShuttleAdminRecordQuery, timestamp: string,
  select: (docs: QueryDocumentSnapshot[]) => (T | undefined)[] | Promise<(T | undefined)[]>) {
  const scope = digest([query.section, query.routeId, query.date, query.publicationStatus]);
  let cursor = readRecordCursor(query.cursor, scope);
  const items: T[] = [];
  const next = () => cursor ? Buffer.from(JSON.stringify([scope, ...cursor])).toString("base64url") : null;
  for (let scanned = 0; scanned < PAGE_SCAN_LIMIT; scanned += PAGE_SIZE) {
    const page = await (cursor ? source.startAfter(...cursor) : source).limit(PAGE_SIZE + 1).get();
    const docs = page.docs.slice(0, PAGE_SIZE);
    const matches = await select(docs);
    for (const [index, document] of docs.entries()) {
      cursor = [document.get(timestamp) as string, document.id];
      const item = matches[index];
      if (item !== undefined) items.push(item);
      if (items.length === PAGE_SIZE) return { items, nextCursor: index + 1 < page.docs.length ? next() : null };
    }
    if (page.docs.length <= PAGE_SIZE) return { items, nextCursor: null };
  }
  return { items, nextCursor: next() };
}

function verificationState(value: unknown): ShuttleAdminHistoryState | undefined {
  if (value === "verifying" || value === "published" || value === "superseded" || value === "delayed") return value;
}

async function historyPageBatch(database: Firestore, docs: QueryDocumentSnapshot[], query: ShuttleAdminRecordQuery) {
  const entries = docs.map(document => historySummary(document.data() as StoredHistory))
    .map(entry => matchesShuttleAdminRecord(entry, query) ? entry : undefined);
  const legacyIds = [...new Set(entries.flatMap(entry => entry && !entry.verificationState && docId.test(entry.requestId) ? [entry.requestId] : []))];
  const requests = database.collection(REQUESTS);
  const legacy = legacyIds.length ? await database.getAll(...legacyIds.map(id => requests.doc(id)), { fieldMask: ["state"] }) : [];
  const statuses = new Map(legacy.map(document => [document.id, verificationState(document.get("state"))]));
  return entries.map(entry => {
    if (!entry) return undefined;
    const state = entry.verificationState ?? statuses.get(entry.requestId);
    if (query.publicationStatus && state !== query.publicationStatus) return undefined;
    return state ? { ...entry, verificationState: state } : entry;
  });
}

export async function listShuttleAdminPage(query: ShuttleAdminRecordQuery): Promise<ShuttleAdminRecordPage> {
  const database = db();
  const byId = FieldPath.documentId();
  if (query.section === "drafts") {
    const source = database.collection(DRAFTS).select("id", "revision", "draft", "updatedAt", "deleted").orderBy("updatedAt", "desc").orderBy(byId, "desc");
    return { section: query.section, ...await scanRecordPage(source, query, "updatedAt", docs => docs.map(document => {
      const item = liveDraft(document.data() as DraftDocument);
      return item && matchesShuttleAdminDraft(item.draft, query) ? item : undefined;
    })) };
  }
  if (query.section === "requests") {
    const source = database.collection(REQUESTS).select(...requestSummaryFields).orderBy("createdAt", "desc").orderBy(byId, "desc");
    return { section: query.section, ...await scanRecordPage(source, query, "createdAt", docs => docs.map(document => {
      const item = requestSummary(document.data() as RequestSummaryFields);
      return (!query.publicationStatus || query.publicationStatus === item.state) && matchesShuttleAdminRecord(item, query) ? item : undefined;
    })) };
  }
  const source = database.collection(HISTORY).select(...historyFields).orderBy("createdAt", "desc").orderBy(byId, "desc");
  return { section: query.section, ...await scanRecordPage(source, query, "createdAt", docs => historyPageBatch(database, docs, query)) };
}

export async function listShuttleAdminHistoryForRequests(ids: string[]): Promise<ShuttleAdminHistory[]> {
  const requested = [...new Set(ids)].filter(id => docId.test(id)).slice(0, WATCHED_REQUEST_LIMIT);
  if (!requested.length) return [];
  const database = db();
  const history = database.collection(HISTORY).select(...historyFields);
  const lookups = [];
  for (let index = 0; index < requested.length; index += PAGE_SIZE) {
    lookups.push(history.where("requestId", "in", requested.slice(index, index + PAGE_SIZE)).get());
  }
  const batches = await Promise.all(lookups);
  const records = await historyPageBatch(database, batches.flatMap(batch => batch.docs), { section: "history" });
  return records.filter((entry): entry is ShuttleAdminHistory => entry !== undefined);
}

export async function listShuttleAdminTrackedRequests(ids: string[] = []): Promise<ShuttleAdminRequestSummary[]> {
  const database = db();
  const requests = database.collection(REQUESTS);
  const summary = requests.select(...requestSummaryFields);
  const states = ["queued", "processing", "verifying", "delayed"] as const;
  const watched = [...new Set(ids)].filter(id => docId.test(id)).slice(0, WATCHED_REQUEST_LIMIT);
  const [active, recent, explicit] = await Promise.all([
    // Active requests only. A per-state limit before sorting would select by hashed document ID.
    summary.where("state", "in", states).get(),
    summary.orderBy("createdAt", "desc").orderBy(FieldPath.documentId(), "desc").limit(PAGE_SIZE).get(),
    watched.length ? database.getAll(...watched.map(id => requests.doc(id)), { fieldMask: [...requestSummaryFields] }) : [],
  ]);
  const failed = recent.docs.find(document => document.get("state") === "failed");
  const latest = states.flatMap(state => active.docs.filter(document => document.get("state") === state)
    .sort((a, b) => b.get("createdAt").localeCompare(a.get("createdAt")) || b.id.localeCompare(a.id))
    .slice(0, TRACKED_REQUESTS_PER_STATE));
  const records: DocumentSnapshot[] = [...latest, ...(failed ? [failed] : []), ...explicit];
  return [...new Map(records.filter(document => document.exists).map(document => [document.id, requestSummary(document.data() as RequestSummaryFields)])).values()]
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id));
}

export async function getShuttleDraft(id: string) {
  return liveDraft((await db().collection(DRAFTS).doc(id).get()).data() as DraftDocument | undefined);
}

function assertDraftRevision(actual: number | undefined, expected: number) {
  if ((actual ?? 0) !== expected) throw new ShuttleAdminStoreError("초안이 변경되었습니다. 최신 초안을 다시 확인해 주세요.", 409, "DRAFT_CONFLICT");
}

export async function saveShuttleDraft({ id, expectedRevision, draft, uid, scheduleVersion }: { id: string; expectedRevision: number; draft: ShuttleAdminDraft; uid: string; scheduleVersion?: string }) {
  const database = db(), ref = database.collection(DRAFTS).doc(id);
  return database.runTransaction(async tx => {
    const previous = (await tx.get(ref)).data() as (DraftDocument & { authorUid?: string }) | undefined;
    assertDraftRevision(liveDraft(previous)?.revision, expectedRevision);
    const stored: StoredShuttleDraft = { id, draft, revision: (previous?.revision ?? 0) + 1, updatedAt: new Date().toISOString() };
    tx.set(ref, { ...stored, authorUid: previous?.authorUid ?? uid, actorUid: uid, ...(scheduleVersion ? { scheduleVersion } : {}) });
    return stored;
  });
}

export async function deleteShuttleDraft({ id, expectedRevision, uid }: { id: string; expectedRevision: number; uid: string }) {
  const database = db(), ref = database.collection(DRAFTS).doc(id);
  await database.runTransaction(async tx => {
    const current = liveDraft((await tx.get(ref)).data() as DraftDocument | undefined);
    if (!current) throw new ShuttleAdminStoreError("초안을 찾을 수 없습니다.", 404, "DRAFT_NOT_FOUND");
    assertDraftRevision(current.revision, expectedRevision);
    tx.set(ref, { id, revision: expectedRevision + 1, deleted: true, deletedAt: new Date().toISOString(), actorUid: uid });
  });
}

export async function getShuttleHistory(id: string, includeRegular = false) {
  const entry = (await db().collection(HISTORY).doc(id).get()).data() as StoredHistory | undefined;
  if (!entry) return null;
  const store = firebasePublicDataStore();
  const regularRouteIds = entry.regularRouteIds ?? [];
  const restoreRegular = includeRegular && regularRouteIds.length > 0;
  try {
    const previous = await readStoredPublicManifest(store, entry.previousSnapshotVersion);
    const [previousBuses, previousCalendar] = await Promise.all([
      restoreRegular ? readPublicSnapshotFile<ShuttleBusSchedule[]>(store, previous, BUS_FILE) : [],
      readPublicSnapshotFile<ShuttleSpecialPeriods>(store, previous, CALENDAR_FILE),
    ]);
    let regularScopes = entry.regularScopes;
    if (restoreRegular && regularScopes === undefined) {
      const after = await readStoredPublicManifest(store, entry.snapshotVersion);
      const afterBuses = await readPublicSnapshotFile<ShuttleBusSchedule[]>(store, after, BUS_FILE);
      regularScopes = recoverRegularRestoreScopes(previousBuses, afterBuses, regularRouteIds, entry.createdAt);
    }
    return { history: historySummary(entry), previousBuses, previousCalendar, specialIds: entry.specialIds ?? [], regularRouteIds, regularScopes };
  } catch {
    throw new ShuttleAdminStoreError("복원에 필요한 시간표 원본이 없거나 손상되어 확인할 수 없습니다.", 409, "RESTORE_SOURCE_UNAVAILABLE");
  }
}

function existingRequest(request: StoredRequest, fingerprint: string) {
  if (request.fingerprint !== fingerprint) throw new ShuttleAdminStoreError("같은 재시도 키에 다른 요청이 등록되었습니다.", 409, "REQUEST_KEY_CONFLICT");
  return requestSummary(request);
}

export async function findShuttleRequest(uid: string, idempotencyKey: string, fingerprint: string) {
  const request = (await db().collection(REQUESTS).doc(digest([uid, idempotencyKey])).get()).data() as StoredRequest | undefined;
  return request ? existingRequest(request, fingerprint) : null;
}

export async function getShuttleRequestByKey(uid: string, idempotencyKey: string) {
  const request = (await db().collection(REQUESTS).doc(digest([uid, idempotencyKey])).get()).data() as StoredRequest | undefined;
  return request ? requestSummary(request) : null;
}

export async function resolveUnreceivedShuttleRequest(uid: string, idempotencyKey: string) {
  const database = db(), id = digest([uid, idempotencyKey]);
  return database.runTransaction(async tx => {
    const request = (await tx.get(database.collection(REQUESTS).doc(id))).data() as StoredRequest | undefined;
    if (request) return requestSummary(request);
    const closed = database.collection(CLOSED_REQUEST_KEYS).doc(id);
    if (!(await tx.get(closed)).data()) tx.create(closed, { actorUid: uid, closedAt: new Date().toISOString() });
    return null;
  });
}

function assertScheduleVersion(active: ActivePublicData, request: Pick<PublicationInput, "expectedScheduleVersion" | "expectedOwnershipRevision">) {
  if (shuttleScheduleVersion(active) !== request.expectedScheduleVersion || (active.shuttleOwnership?.revision ?? 0) !== request.expectedOwnershipRevision) {
    throw new ShuttleAdminStoreError("셔틀 시간표가 변경되었습니다. 다시 미리보기해 주세요.", 409, "SCHEDULE_CONFLICT");
  }
}

export async function enqueueShuttleRequest(input: PublicationInput) {
  const database = db(), id = digest([input.uid, input.idempotencyKey]), ref = database.collection(REQUESTS).doc(id);
  return database.runTransaction(async tx => {
    const request = (await tx.get(ref)).data() as StoredRequest | undefined;
    if (request) return existingRequest(request, input.fingerprint);
    if ((await tx.get(database.collection(CLOSED_REQUEST_KEYS).doc(id))).data()) {
      throw new ShuttleAdminStoreError("이미 종료된 재시도 키입니다. 새 요청으로 제출해 주세요.", 409, "REQUEST_KEY_CLOSED");
    }
    requirePublishing();
    const active = requireActive(parseActivePublicData((await tx.get(activePublicDataReference(database))).data()));
    assertScheduleVersion(active, input);
    if (input.draft) {
      const draft = liveDraft((await tx.get(database.collection(DRAFTS).doc(input.draft.id))).data() as DraftDocument | undefined);
      if (!draft) throw new ShuttleAdminStoreError("초안을 찾을 수 없습니다.", 404, "DRAFT_NOT_FOUND");
      assertDraftRevision(draft.revision, input.draft.revision);
    }
    const { routeDates, ...scheduleCandidate } = input.candidate;
    const candidateJson = JSON.stringify(scheduleCandidate);
    if (Buffer.byteLength(candidateJson) + Buffer.byteLength(JSON.stringify(routeDates ?? [])) > 700 * 1024) {
      throw new ShuttleAdminStoreError("발행 요청이 저장할 수 있는 크기를 초과했습니다.", 400, "REQUEST_TOO_LARGE");
    }
    const now = new Date(), dispatchEnabled = shuttlePublicationDispatchEnabled();
    const stored: StoredRequest = {
      id, state: "queued", kind: input.kind, reason: input.reason, actorUid: input.uid, createdAt: now.toISOString(),
      dates: [...new Set([...scheduleCandidate.dates, ...(scheduleCandidate.regularDates ?? [])])].sort(), routeIds: scheduleCandidate.affectedRoutes,
      ...(routeDates ? { routeDates } : {}),
      fingerprint: input.fingerprint, expectedScheduleVersion: input.expectedScheduleVersion, expectedOwnershipRevision: input.expectedOwnershipRevision,
      candidate: JSON.parse(candidateJson) as ShuttleAdminCandidate, attempts: 0, ...(input.draft ? { draft: input.draft } : {}),
      ...(dispatchEnabled ? { dispatchSequence: 1 } : {}),
    };
    tx.create(ref, stored);
    if (dispatchEnabled) createShuttlePublicationOutbox(tx, database, id, 1, now.getTime());
    return requestSummary(stored);
  });
}

export async function retryShuttleRequest({ id, uid }: { id: string; uid: string }) {
  requirePublishing();
  const database = db(), ref = database.collection(REQUESTS).doc(id);
  return database.runTransaction(async tx => {
    const request = (await tx.get(ref)).data() as StoredRequest | undefined;
    if (!request) throw new ShuttleAdminStoreError("발행 요청을 찾을 수 없습니다.", 404, "REQUEST_NOT_FOUND");
    if (request.activationRevision) return requestSummary(request);
    const dispatchEnabled = shuttlePublicationDispatchEnabled();
    if (request.state !== "failed") {
      const sequence = request.dispatchSequence;
      if (request.state !== "queued" || !dispatchEnabled || !request.dispatchRetryable || !sequence ||
          (request.lease && request.lease.expiresAt > Date.now()) ||
          !await isExhaustedShuttleDispatchRetryable(tx, database, id, sequence)) return requestSummary(request);
    }
    const retried = { ...request, state: "queued" as const, error: "", lease: null, dispatchRetryable: undefined };
    const dispatchSequence = (request.dispatchSequence ?? 0) + 1;
    const queuedAt = Date.now();
    tx.update(ref, {
      state: retried.state, error: retried.error, lease: null, lastRetryBy: uid, queuedAt,
      ...(request.dispatchRetryable ? { dispatchRetryable: FieldValue.delete() } : {}),
      ...(dispatchEnabled || request.dispatchSequence !== undefined ? { dispatchSequence } : {}),
    });
    if (dispatchEnabled) createShuttlePublicationOutbox(tx, database, id, dispatchSequence, queuedAt);
    return requestSummary({ ...retried, queuedAt });
  });
}

export async function withdrawShuttleRequest({ id, uid }: { id: string; uid: string }) {
  const database = db(), ref = database.collection(REQUESTS).doc(id);
  return database.runTransaction(async tx => {
    const request = (await tx.get(ref)).data() as StoredRequest | undefined;
    if (!request) throw new ShuttleAdminStoreError("발행 요청을 찾을 수 없습니다.", 404, "REQUEST_NOT_FOUND");
    if (request.state === "withdrawn") return requestSummary(request);
    if (request.state !== "queued" || request.activationRevision) {
      throw new ShuttleAdminStoreError("대기 중인 발행 요청만 철회할 수 있습니다.", 409, "REQUEST_NOT_QUEUED");
    }
    const state = "withdrawn";
    tx.update(ref, { state, withdrawnBy: uid, withdrawnAt: new Date().toISOString() });
    return requestSummary({ ...request, state });
  });
}

export async function listPendingShuttleRequestIds() {
  requirePublishing();
  const requestCollection = db().collection(REQUESTS);
  const states: ShuttleAdminRequestState[] = ["queued", "processing", "verifying", "delayed"];
  const lists = await Promise.all(states.map(state => requestCollection.where("state", "==", state).limit(10).get()));
  return lists.flatMap(list => list.docs.flatMap(document => {
    const request = document.data() as StoredRequest;
    return request.state !== "processing" || !request.lease || request.lease.expiresAt <= Date.now() ? [document.id] : [];
  }));
}

async function claimRequest(id: string) {
  const database = db(), ref = database.collection(REQUESTS).doc(id), token = randomUUID();
  return database.runTransaction(async tx => {
    const request = (await tx.get(ref)).data() as StoredRequest | undefined;
    if (!request || request.activationRevision || request.state !== "queued" && request.state !== "processing") return null;
    const now = Date.now();
    if (request.lease && request.lease.expiresAt > now) return null;
    const lease = { token, expiresAt: now + LEASE_MS };
    const queueWaitMs = request.state === "queued" ? queueAge(request, now) : undefined;
    const attempts = request.attempts + 1;
    tx.update(ref, {
      state: "processing", lease, attempts,
      ...(request.dispatchRetryable ? { dispatchRetryable: FieldValue.delete() } : {}),
    });
    return { ...request, state: "processing" as const, lease, attempts, queueWaitMs };
  });
}

function verifyCandidate(candidate: ShuttleAdminCandidate, basis: Awaited<ReturnType<typeof readSchedule>>, now: Date, kind: ShuttleAdminRequestKind) {
  const date = getKoreaDateTimeParts(now);
  const today = [date.year, String(date.month).padStart(2, "0"), String(date.date).padStart(2, "0")].join("-");
  const expired = [...candidate.dates, ...(candidate.regularDates ?? [])].filter(value => value < today);
  if (expired.length) throw new ShuttleAdminStoreError(`적용일이 경과했습니다. ${[...new Set(expired)].sort().join(", ")}`, 409, "DATES_ELAPSED");
  const issue = validateCandidateDates(candidate, basis.holidays, now)[0] ?? validateRegularPublication(basis, candidate, now, kind)[0];
  if (issue) throw new ShuttleAdminStoreError(issue.message, 409, "SCHEDULE_POLICY_CHANGED");
}

class StalePublicationBase extends Error {}

async function activateShuttleRequest(request: StoredRequest & { lease: NonNullable<StoredRequest["lease"]> }, basis: Awaited<ReturnType<typeof readSchedule>>, manifest: ActivePublicData["manifest"]) {
  const database = db(), pointer = activePublicDataReference(database), ref = database.collection(REQUESTS).doc(request.id);
  return database.runTransaction(async tx => {
    const [pointerSnapshot, requestSnapshot] = await Promise.all([tx.get(pointer), tx.get(ref)]);
    const active = requireActive(parseActivePublicData(pointerSnapshot.data()));
    const current = requestSnapshot.data() as StoredRequest | undefined;
    if (!current || current.activationRevision || current.state !== "processing" || current.lease?.token !== request.lease.token || current.lease.expiresAt <= Date.now()) return false;
    assertScheduleVersion(active, request);
    if (active.revision !== basis.active.revision || (active.shuttleOwnership?.revision ?? 0) !== basis.ownershipRevision) throw new StalePublicationBase();
    verifyCandidate(request.candidate, basis, new Date(), request.kind);
    const previous = active.shuttleOwnership;
    const specialIds = [...new Set([...(previous?.specialIds ?? []), ...request.candidate.specialIds])].sort();
    const regularRouteIds = [...new Set([...(previous?.regularRouteIds ?? []), ...request.candidate.regularRouteIds])].sort();
    const revision = active.revision + 1;
    const scheduleVersion = shuttleScheduleVersion({ manifest, revision });
    const entry: StoredHistory = {
      id: request.id, requestId: request.id, kind: request.kind, reason: request.reason, actorUid: request.actorUid,
      createdAt: new Date().toISOString(), ...recordScope(request),
      previousScheduleVersion: basis.scheduleVersion, previousSnapshotVersion: active.manifest.version,
      scheduleVersion, snapshotVersion: manifest.version, activationRevision: revision, verificationState: "verifying",
      specialIds: request.candidate.specialIds, regularRouteIds: request.candidate.regularRouteIds,
      ...(request.candidate.regularScopes ? { regularScopes: request.candidate.regularScopes } : {}),
    };
    tx.update(pointer, { manifest, revision, shuttleOwnership: { revision: basis.ownershipRevision + 1, specialIds, regularRouteIds } });
    tx.update(ref, { state: "verifying", activationRevision: revision, scheduleVersion, lease: null, error: "" });
    tx.create(database.collection(HISTORY).doc(request.id), entry);
    return true;
  });
}

async function failShuttleRequest(request: StoredRequest, error: unknown) {
  const database = db(), ref = database.collection(REQUESTS).doc(request.id);
  await database.runTransaction(async tx => {
    const current = (await tx.get(ref)).data() as StoredRequest | undefined;
    if (!current || current.activationRevision || current.state !== "processing" || !current.lease ||
        current.lease.token !== request.lease?.token || current.lease.expiresAt <= Date.now()) return;
    const failure = error instanceof ShuttleAdminStoreError ? error : undefined;
    const state = failure?.code === "DATES_ELAPSED" ? "elapsed" : failure?.status === 409 ? "conflict" : "failed";
    tx.update(ref, { state, lease: null, error: failure?.message ?? "발행 작업을 완료하지 못했습니다. 다시 시도해 주세요." });
  });
}

function confirmedShuttleRequestState(request: Pick<StoredRequest, "activationRevision" | "scheduleVersion">, active: ActivePublicData, observedVersion?: string) {
  if (request.activationRevision && active.revision > request.activationRevision && shuttleScheduleVersion(active) !== request.scheduleVersion) return "superseded";
  return observedVersion && observedVersion === request.scheduleVersion ? "published" : "delayed";
}

export async function readPublicShuttleScheduleVersion(origin = "https://campus.syu.kr") {
  try {
    const response = await fetch(new URL("/api/shuttle-schedule", origin), { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return undefined;
    const data = await response.json() as { scheduleVersion?: unknown };
    return typeof data.scheduleVersion === "string" ? data.scheduleVersion : undefined;
  } catch { return undefined; }
}

async function confirmShuttleRequest(id: string, readVersion: () => Promise<string | undefined>) {
  const database = db(), ref = database.collection(REQUESTS).doc(id);
  const observed = await readVersion();
  return database.runTransaction(async tx => {
    const [requestSnapshot, activeSnapshot] = await Promise.all([tx.get(ref), tx.get(activePublicDataReference(database))]);
    const request = requestSnapshot.data() as StoredRequest | undefined;
    if (!request) return null;
    if (!request.activationRevision || request.state !== "verifying" && request.state !== "delayed") return requestSummary(request);
    const active = requireActive(parseActivePublicData(activeSnapshot.data()));
    const state = confirmedShuttleRequestState(request, active, observed);
    tx.update(ref, { state });
    tx.update(database.collection(HISTORY).doc(request.id), { verificationState: state });
    return requestSummary({ ...request, state });
  });
}

// Re-read after the public pointer cache expires. Keep time for the final 8s HTTP
// timeout inside the 120s target, without claiming or activating the request again.
export async function recheckShuttlePublication(
  id: string, activatedAt: number, readVersion = readPublicShuttleScheduleVersion,
) {
  requirePublishing();
  let request: ShuttleAdminRequestSummary | null = null;
  for (const offset of [31_000, 105_000]) {
    const delay = activatedAt + offset - Date.now();
    if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
    request = await confirmShuttleRequest(id, readVersion);
    if (request?.state !== "delayed") break;
  }
  return request;
}

export async function processShuttlePublication(
  id: string,
  readVersion = readPublicShuttleScheduleVersion,
  onStage?: (stage: "claimed" | "activated", queueWaitMs?: number) => void,
) {
  requirePublishing();
  const claimed = await claimRequest(id);
  if (claimed) {
    onStage?.("claimed", claimed.queueWaitMs);
    try {
      const store = firebasePublicDataStore();
      for (let attempt = 0; ; attempt++) {
        const basis = await readSchedule(store, requireActive(await store.readActive()));
        assertScheduleVersion(basis.active, claimed);
        verifyCandidate(claimed.candidate, basis, new Date(), claimed.kind);
        const overrides = new Map<PublicDataFile, Buffer>();
        for (const [file, before, after] of [[BUS_FILE, basis.buses, claimed.candidate.buses], [CALENDAR_FILE, basis.calendar, claimed.candidate.calendar]] as const) {
          const payload = JSON.stringify(after);
          if (JSON.stringify(before) !== payload) overrides.set(file, Buffer.from(payload));
        }
        let manifest = basis.active.manifest;
        if (overrides.size) {
          const snapshot = await buildPublicDataSnapshotFromActive(store, basis.active, `shuttle-${randomUUID()}`, overrides);
          await uploadPublicSnapshot(store, snapshot.manifest, snapshot.payloads);
          await verifyPublicSnapshot(store, snapshot.manifest);
          manifest = snapshot.manifest;
        }
        try {
          if (await activateShuttleRequest(claimed, basis, manifest)) onStage?.("activated");
          break;
        } catch (error) {
          if (!(error instanceof StalePublicationBase) || attempt >= 2) throw error;
        }
      }
    } catch (error) { await failShuttleRequest(claimed, error); }
  }
  const request = (await db().collection(REQUESTS).doc(id).get()).data() as StoredRequest | undefined;
  if (!request) return null;
  return request.activationRevision && (request.state === "verifying" || request.state === "delayed") ? confirmShuttleRequest(id, readVersion) : requestSummary(request);
}
