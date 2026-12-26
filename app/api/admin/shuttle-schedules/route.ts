import { createHash } from "node:crypto";
import { AdminAuthError, requireAdmin } from "@/lib/server/admin-auth";
import { ApiError, enforceRateLimit, readJsonBody } from "@/lib/server/http";
import {
  ShuttleAdminStoreError, deleteShuttleDraft, enqueueShuttleRequest, findShuttleRequest,
  getLatestShuttlePublicationTime, getShuttleAdminActive, getShuttleDraft, getShuttleHistory, getShuttleRequestByKey, listShuttleAdmin,
  listShuttleAdminHistoryForRequests, listShuttleAdminPage, listShuttleAdminTrackedRequests,
  resolveUnreceivedShuttleRequest, retryShuttleRequest, saveShuttleDraft, shuttleAdminPublishingEnabled, withdrawShuttleRequest,
} from "@/lib/server/shuttle-admin-store";
import {
  ShuttleAdminInputError, buildShuttleAdminChange, parseShuttleAdminDraft, restoreShuttleAdminChange,
  shuttleActiveDrafts, shuttleAdminId, shuttleAdminObject, shuttleAdminText, type ShuttleAdminChange,
} from "@/lib/shuttle-admin";
import { matchesShuttleAdminRegularScope } from "@/lib/shuttle-admin-record-scope";
import { getShuttleDayStatus } from "@/lib/shuttle-schedule";
import { findRegularWeekday, legacyShuttleOrigins, regularScheduleKeys, shuttleCalendarForBuses, shuttleDate, shuttleKoreaDate } from "@/lib/shuttle-regular";
import { shuttleAdminRecordSections, shuttleAdminRequestStates, shuttleAdminRouteIds, type ShuttleAdminLegacyRegular,
  type ShuttleAdminPreview, type ShuttleAdminRecordQuery, type ShuttleAdminRequestKind, type ShuttleAdminResponse,
} from "@/types/shuttle-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

function respond(value: unknown, status = 200) {
  return Response.json(value, { headers, status });
}

function failure(error: unknown) {
  if (error instanceof ShuttleAdminInputError) return respond({ error: error.message, field: error.field, rowId: error.rowId, code: "INVALID_INPUT" }, 400);
  if (error instanceof AdminAuthError || error instanceof ApiError || error instanceof ShuttleAdminStoreError) {
    return respond({ error: error.message, ...("code" in error ? { code: error.code } : {}), ...("field" in error ? { field: error.field } : {}) }, error.status);
  }
  console.error("[Shuttle admin] request failed", error);
  return respond({ error: "셔틀 관리 요청을 완료하지 못했습니다. 상태를 다시 확인해 주세요.", code: "SHUTTLE_ADMIN_UNAVAILABLE" }, 503);
}

function revision(value: unknown, field = "expectedRevision") {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new ShuttleAdminInputError(field);
  return value;
}

type Active = Awaited<ReturnType<typeof getShuttleAdminActive>>;

function options<T extends string>(value: string, allowed: readonly T[], field: string) {
  const match = allowed.find(option => option === value);
  if (!match) throw new ShuttleAdminInputError(field);
  return match;
}

function recordQuery(params: URLSearchParams, section: string): ShuttleAdminRecordQuery {
  const routeId = params.get("routeId"), date = params.get("date"), state = params.get("publicationStatus"), cursor = params.get("cursor");
  if (date !== null && !shuttleDate(date)) throw new ShuttleAdminInputError("date");
  return {
    section: options(section, shuttleAdminRecordSections, "section"),
    ...(routeId !== null ? { routeId: options(routeId, shuttleAdminRouteIds, "routeId") } : {}),
    ...(date !== null ? { date } : {}),
    ...(state !== null ? { publicationStatus: options(state, shuttleAdminRequestStates, "publicationStatus") } : {}),
    ...(cursor !== null ? { cursor } : {}),
  };
}

function legacyRegularForAdmin(buses: Active["buses"]): ShuttleAdminLegacyRegular[] {
  return shuttleAdminRouteIds.flatMap(routeId => {
    const bus = buses.find(item => item.id === routeId);
    if (!bus) return [];
    return regularScheduleKeys.map(key => ({
      id: `${routeId}-${key}`, routeId, origin: legacyShuttleOrigins[routeId],
      season: key.endsWith("Vacation") ? "vacation" : "semester",
      dayGroup: key.startsWith("friday") ? "friday" : "mondayToThursday",
      times: bus.schedules[key],
    }));
  });
}

function reviewFingerprint(change: ShuttleAdminChange) {
  const rows = change.changes.map(({ routeId, origin, date, before, after, unconfirmed, closed }) => [routeId, origin, date, before, after, !!unconfirmed, !!closed]);
  return createHash("sha256").update(JSON.stringify([change.candidate, rows, change.historicalDates, change.issues])).digest("hex");
}

async function targetChange(base: Active, target: Record<string, unknown>, now: Date): Promise<{ change: ShuttleAdminChange; previousScheduleVersion?: string }> {
  if (target.kind === "cancel") {
    const id = shuttleAdminId(target.id);
    const draft = shuttleActiveDrafts(base.buses, base.calendar, now, true).find(item => item.id === id);
    if (!draft || draft.kind !== "special") throw new ApiError("취소할 특별운행이 없습니다.", 404);
    return { change: buildShuttleAdminChange(base, draft, now, true) };
  }
  if (target.kind === "restore") {
    const includeRegular = target.includeRegular === true;
    const record = await getShuttleHistory(shuttleAdminId(target.historyId, "historyId"), includeRegular);
    if (!record) throw new ApiError("복원할 발행 이력이 없습니다.", 404);
    return { change: restoreShuttleAdminChange(base, record, now, includeRegular), previousScheduleVersion: record.history.previousScheduleVersion };
  }
  throw new ShuttleAdminInputError("target");
}

export async function GET(req: Request) {
  try {
    const { uid } = await requireAdmin(req);
    await enforceRateLimit(req, "admin-shuttle-read", { limit: 120, windowMs: 60_000 });
    const { searchParams: params, origin } = new URL(req.url);
    const key = params.get("idempotencyKey");
    if (key !== null) return respond({ request: await getShuttleRequestByKey(uid, shuttleAdminId(key, "idempotencyKey")) });
    const draftId = params.get("draftId");
    if (draftId !== null) return respond({ item: await getShuttleDraft(shuttleAdminId(draftId, "draftId")) ?? null });
    const section = params.get("section");
    if (section !== null) return respond(await listShuttleAdminPage(recordQuery(params, section)));
    const view = params.get("view");
    const requestIds = [...new Set(params.getAll("requestId"))];
    if (requestIds.length > 50) throw new ShuttleAdminInputError("requestId");
    if (view === "tracked") {
      return respond({ requests: await listShuttleAdminTrackedRequests(requestIds.map(id => shuttleAdminId(id, "requestId"))) });
    }
    if (view === "history-summaries") {
      return respond({ history: await listShuttleAdminHistoryForRequests(requestIds.map(id => shuttleAdminId(id, "requestId"))) });
    }
    if (view !== null && view !== "workbench") throw new ShuttleAdminInputError("view");
    const workbench = view === "workbench";
    const [base, list, latestShuttlePublishedAt] = await Promise.all([
      getShuttleAdminActive(),
      workbench ? { drafts: [], requests: [], history: [] } : listShuttleAdmin(),
      workbench ? getLatestShuttlePublicationTime() : undefined,
    ]);
    const now = new Date(), today = shuttleKoreaDate(now);
    const activeDrafts = shuttleActiveDrafts(base.buses, base.calendar, now, true);
    const calendar = shuttleCalendarForBuses(base.buses, base.calendar);
    const state = getShuttleDayStatus({ dateString: today, specialPeriods: calendar, holidays: base.holidays, now });
    const activeStatuses: NonNullable<ShuttleAdminResponse["activeStatuses"]> = {};
    for (const draft of activeDrafts) {
      const ended = draft.kind === "special" ? draft.rows.every(row => row.dates.every(date => date < today))
        : draft.profiles.every(profile => (findRegularWeekday(profile, "end") ?? "") < today);
      const todayRows = draft.kind === "special" ? draft.rows.filter(row => row.dates.includes(today)) : [];
      const routeIds = draft.kind === "special" ? todayRows.map(row => row.routeId) : draft.profiles
        .filter(profile => matchesShuttleAdminRegularScope(profile, { date: today })).map(profile => profile.routeId);
      const suspended = todayRows.length > 0 && todayRows.every(row => row.mode === "suspend");
      const statusToday = state.operationStatus === "regular" ? suspended ? "closed" : "active"
        : state.operationStatus === "exception" && !state.serviceExceptions.some(item => routeIds.some(id => id === item.routeId))
          ? "closed" : state.operationStatus;
      activeStatuses[draft.id] = ended ? "ended" : routeIds.length ? statusToday : "scheduled";
    }
    const editablePeriodIds = new Set(activeDrafts.flatMap(draft => draft.kind === "special" ? draft.rows.map(row => row.id) : []));
    const publishingEnabled = shuttleAdminPublishingEnabled();
    const manualWorkflowAvailable = publishingEnabled && process.env.VERCEL_ENV === "production" && origin === "https://campus.syu.kr" &&
      process.env.SHUTTLE_DISPATCH_TARGET !== "staging" && process.env.SHUTTLE_PUBLICATION_STAGING !== "1";
    const response: ShuttleAdminResponse = { ...list, activeDrafts, activeStatuses, scheduleVersion: base.scheduleVersion,
      legacyRegular: legacyRegularForAdmin(base.buses),
      archivedSpecials: base.calendar.specialPeriods.filter(period => !editablePeriodIds.has(period.id)),
      cataloguePolicy: { calendar, holidays: base.holidays, nowIso: now.toISOString() },
      managedRegularRouteIds: shuttleAdminRouteIds.filter(id => base.active.shuttleOwnership?.regularRouteIds.includes(id)),
      activePublishedAt: base.active.manifest.publishedAt,
      latestShuttlePublishedAt: latestShuttlePublishedAt ?? list.history[0]?.createdAt,
      publishingEnabled, manualWorkflowAvailable };
    return respond(response);
  } catch (error) { return failure(error); }
}

export async function POST(req: Request) {
  try {
    const { uid } = await requireAdmin(req);
    const raw = shuttleAdminObject(await readJsonBody(req, 256 * 1024));
    await enforceRateLimit(req, "admin-shuttle-write", { limit: 45, windowMs: 60_000 });

    if (raw.action === "save-draft") {
      const draft = parseShuttleAdminDraft(raw.draft, true);
      const { scheduleVersion } = await getShuttleAdminActive();
      return respond({ item: await saveShuttleDraft({ id: draft.id, expectedRevision: revision(raw.expectedRevision), draft, uid, scheduleVersion }) });
    }
    if (raw.action === "delete-draft") {
      await deleteShuttleDraft({ id: shuttleAdminId(raw.id), expectedRevision: revision(raw.expectedRevision), uid });
      return respond({ deleted: true });
    }
    if (raw.action === "retry") return respond({ request: await retryShuttleRequest({ id: shuttleAdminId(raw.id), uid }) });
    if (raw.action === "withdraw") return respond({ request: await withdrawShuttleRequest({ id: shuttleAdminId(raw.id), uid }) });
    if (raw.action === "resolve-unreceived") {
      return respond({ request: await resolveUnreceivedShuttleRequest(uid, shuttleAdminId(raw.idempotencyKey, "idempotencyKey")) });
    }
    if (raw.action === "preview") {
      const base = await getShuttleAdminActive(), now = new Date();
      const { change, previousScheduleVersion } = raw.target
        ? await targetChange(base, shuttleAdminObject(raw.target), now)
        : { change: buildShuttleAdminChange(base, parseShuttleAdminDraft(raw.draft), now), previousScheduleVersion: undefined };
      const firstRegularOwnershipRoutes = shuttleAdminRouteIds.filter(id => change.candidate.regularRouteIds?.includes(id)
        && !base.active?.shuttleOwnership?.regularRouteIds.includes(id));
      const preview: ShuttleAdminPreview = {
        scheduleVersion: base.scheduleVersion, ownershipRevision: base.ownershipRevision, reviewFingerprint: reviewFingerprint(change),
        changes: change.changes, issues: change.issues, historicalDates: change.historicalDates,
        ...(firstRegularOwnershipRoutes.length ? { firstRegularOwnershipRoutes } : {}),
        ...(previousScheduleVersion ? { previousScheduleVersion } : {}),
      };
      return respond({ preview });
    }
    if (raw.action !== "publish" && raw.action !== "cancel" && raw.action !== "restore") throw new ShuttleAdminInputError("action");
    const kind: ShuttleAdminRequestKind = raw.action;
    const id = shuttleAdminId(kind === "restore" ? raw.historyId : raw.id, kind === "restore" ? "historyId" : "id");
    const expectedRevision = kind === "publish" ? revision(raw.expectedRevision) : undefined;
    const ownershipRevision = revision(raw.ownershipRevision, "ownershipRevision");
    const scheduleVersion = shuttleAdminText(raw.scheduleVersion, "scheduleVersion", 128);
    const reviewed = raw.reviewFingerprint;
    if (typeof reviewed !== "string" || !/^[a-f0-9]{64}$/.test(reviewed)) throw new ShuttleAdminInputError("reviewFingerprint", "시간표를 다시 미리보기해 주세요.");
    const idempotencyKey = shuttleAdminId(raw.idempotencyKey, "idempotencyKey");
    const reason = shuttleAdminText(raw.reason, "reason", 500);
    const includeRegular = kind === "restore" && raw.includeRegular === true;
    const fingerprint = createHash("sha256").update(JSON.stringify([kind, id, expectedRevision, ownershipRevision, scheduleVersion, reason, includeRegular, reviewed])).digest("hex");
    const prior = await findShuttleRequest(uid, idempotencyKey, fingerprint);
    if (prior) return respond({ request: prior });

    const base = await getShuttleAdminActive(), now = new Date();
    if (base.scheduleVersion !== scheduleVersion || base.ownershipRevision !== ownershipRevision) {
      throw new ApiError("시간표가 변경되었습니다. 다시 미리보기해 주세요.", 409, undefined, "SCHEDULE_CONFLICT");
    }
    const draft = kind === "publish" ? await getShuttleDraft(id) : undefined;
    if (kind === "publish" && (!draft?.draft || draft.revision !== expectedRevision)) {
      throw new ApiError("초안이 변경되었습니다. 다시 미리보기해 주세요.", 409, undefined, "DRAFT_CONFLICT");
    }
    const change = draft ? buildShuttleAdminChange(base, parseShuttleAdminDraft(draft.draft), now)
      : (await targetChange(base, { kind, id, historyId: id, includeRegular }, now)).change;
    if (reviewFingerprint(change) !== reviewed) {
      throw new ApiError("검토한 적용일 또는 운행표가 변경되었습니다. 다시 미리보기해 주세요.", 409, undefined, "REVIEW_CONFLICT");
    }
    if (change.issues.length) return respond({ error: "시간표 입력을 확인해 주세요.", code: "INVALID_SCHEDULE", issues: change.issues }, 400);
    const request = await enqueueShuttleRequest({
      uid, idempotencyKey, fingerprint, kind, reason, expectedScheduleVersion: scheduleVersion,
      expectedOwnershipRevision: ownershipRevision, ...(draft ? { draft: { id, revision: draft.revision } } : {}),
      candidate: change.candidate,
    });
    return respond({ request }, 202);
  } catch (error) { return failure(error); }
}
