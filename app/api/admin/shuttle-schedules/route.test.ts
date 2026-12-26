// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { AdminAuthError } from "@/lib/server/admin-auth";
import { ShuttleAdminStoreError } from "@/lib/server/shuttle-admin-store";
import { testServiceData } from "@/app/campus/bus-info/preview/service-test-data";
import buses from "@/public/data/shuttle-bus-schedule.json";
import calendar from "@/public/data/shuttle-special-periods.json";
import { GET, POST } from "./route";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), rate: vi.fn(), lookup: vi.fn(), lookupWithFingerprint: vi.fn(),
  active: vi.fn(), draft: vi.fn(), enqueue: vi.fn(), change: vi.fn(), withdraw: vi.fn(), resolveUnreceived: vi.fn(), list: vi.fn(), page: vi.fn(), tracked: vi.fn(), latestPublication: vi.fn(), trackedHistory: vi.fn(),
}));
vi.mock("@/lib/server/admin-auth", async original => ({ ...await original<typeof import("@/lib/server/admin-auth")>(), requireAdmin: mocks.auth }));
vi.mock("@/lib/server/http", async original => ({ ...await original<typeof import("@/lib/server/http")>(), enforceRateLimit: mocks.rate }));
vi.mock("@/lib/server/shuttle-admin-store", async original => ({
  ...await original<typeof import("@/lib/server/shuttle-admin-store")>(),
  getShuttleRequestByKey: mocks.lookup, findShuttleRequest: mocks.lookupWithFingerprint,
  getShuttleAdminActive: mocks.active, getShuttleDraft: mocks.draft, enqueueShuttleRequest: mocks.enqueue,
  withdrawShuttleRequest: mocks.withdraw,
  resolveUnreceivedShuttleRequest: mocks.resolveUnreceived,
  listShuttleAdmin: mocks.list,
  listShuttleAdminPage: mocks.page,
  listShuttleAdminTrackedRequests: mocks.tracked,
  listShuttleAdminHistoryForRequests: mocks.trackedHistory,
  getLatestShuttlePublicationTime: mocks.latestPublication,
}));
vi.mock("@/lib/shuttle-admin", async original => ({ ...await original<typeof import("@/lib/shuttle-admin")>(), buildShuttleAdminChange: mocks.change }));

const path = "https://campus.test/api/admin/shuttle-schedules";
const key = "confirmed-key";
const draft = {
  id: "winter-shuttle", kind: "special", name: "특별운행", sourceUrl: "https://www.syu.ac.kr/notice",
  rows: [{ id: "row", routeId: "shuttle-0", mode: "replace", dates: ["2026-12-08"], times: ["09:00"] }],
};
const body = { action: "publish", id: draft.id, expectedRevision: 2, ownershipRevision: 1, scheduleVersion: "previous-version", idempotencyKey: key, reason: "학교 요청" };
const receipt = { id: "request-1", state: "queued", kind: "publish", actorUid: "admin", reason: body.reason };
const post = (payload: object, origin = "https://campus.test") => POST(new Request(path, { method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify(payload) }));

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.auth.mockResolvedValue({ uid: "admin" });
  mocks.lookup.mockResolvedValue(receipt);
  mocks.lookupWithFingerprint.mockResolvedValue(null);
  mocks.active.mockResolvedValue({ ownershipRevision: body.ownershipRevision, scheduleVersion: body.scheduleVersion });
  mocks.draft.mockResolvedValue({ id: draft.id, revision: body.expectedRevision, draft });
  mocks.change.mockReturnValue({ changes: [], issues: [], candidate: { dates: ["2026-12-08"] } });
  mocks.enqueue.mockResolvedValue(receipt);
  mocks.list.mockResolvedValue({ drafts: [], history: [], requests: [] });
});

it.each([401, 403])("protects receipt and draft lookups and submission with HTTP %s", async status => {
  mocks.auth.mockRejectedValue(new AdminAuthError("접근 권한이 없습니다.", status));
  const get = await GET(new Request(`${path}?idempotencyKey=${key}`));
  expect(get.status).toBe(status);
  expect(get.headers.get("Cache-Control")).toBe("private, no-store");
  expect((await GET(new Request(`${path}?draftId=${draft.id}`))).status).toBe(status);
  expect((await GET(new Request(`${path}?section=history`))).status).toBe(status);
  expect((await GET(new Request(`${path}?view=tracked`))).status).toBe(status);
  expect((await GET(new Request(`${path}?view=history-summaries&requestId=${receipt.id}`))).status).toBe(status);
  expect((await GET(new Request(`${path}?view=workbench`))).status).toBe(status);
  expect((await post(body)).status).toBe(status);
  expect(mocks.lookup).not.toHaveBeenCalled();
  expect(mocks.lookupWithFingerprint).not.toHaveBeenCalled();
  expect(mocks.draft).not.toHaveBeenCalled();
  expect(mocks.enqueue).not.toHaveBeenCalled();
  expect(mocks.page).not.toHaveBeenCalled();
  expect(mocks.tracked).not.toHaveBeenCalled();
  expect(mocks.trackedHistory).not.toHaveBeenCalled();
  expect(mocks.latestPublication).not.toHaveBeenCalled();
});

it("offers manual production workflow guidance only on the publishing production site", async () => {
  mocks.active.mockResolvedValue({ buses, calendar, holidays: testServiceData.holidays,
    active: { manifest: { publishedAt: "2026-11-30T00:00:00.000Z" } }, scheduleVersion: "version" });
  const site = path.replace("campus.test", "campus.syu.kr");
  const available = async (url: string) => {
    const response = await GET(new Request(url + "?view=workbench"));
    expect(response.status).toBe(200);
    return (await response.json()).manualWorkflowAvailable;
  };
  try {
    vi.stubEnv("PUBLIC_DATA_BACKEND", "firebase");
    vi.stubEnv("SHUTTLE_ADMIN_PUBLISH_ENABLED", "1");
    vi.stubEnv("SHUTTLE_DISPATCH_TARGET", undefined);
    vi.stubEnv("SHUTTLE_PUBLICATION_STAGING", undefined);
    vi.stubEnv("VERCEL_ENV", "production");
    expect(await available(site)).toBe(true);
    expect(await available(path)).toBe(false);
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(await available(site)).toBe(false);
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("SHUTTLE_DISPATCH_TARGET", "staging");
    expect(await available(site)).toBe(false);
  } finally { vi.unstubAllEnvs(); }
});

it("lists the current raw base schedules and omitted historical specials without loading private archive pages", async () => {
  const latestShuttlePublishedAt = "2026-11-29T00:00:00.000Z";
  mocks.latestPublication.mockResolvedValueOnce(latestShuttlePublishedAt);
  mocks.active.mockResolvedValue({
    buses, calendar, holidays: testServiceData.holidays,
    active: { manifest: { publishedAt: "2026-11-30T00:00:00.000Z" }, shuttleOwnership: { regularRouteIds: ["shuttle-2"] } },
    scheduleVersion: "version",
  });
  const response = await GET(new Request(`${path}?view=workbench`));
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  const catalogue = await response.json();
  expect(catalogue.legacyRegular).toHaveLength(12);
  expect(catalogue.legacyRegular.find((item: { id: string }) => item.id === "shuttle-1-mondayToThursday").times).toEqual(buses[1].schedules.mondayToThursday);
  expect(catalogue.legacyRegular).toContainEqual(expect.objectContaining({ id: "shuttle-1-fridayVacation", times: [] }));
  expect(catalogue.archivedSpecials).toHaveLength(5);
  expect(catalogue.managedRegularRouteIds).toEqual(["shuttle-2"]);
  expect(catalogue.history).toEqual([]);
  expect(catalogue.latestShuttlePublishedAt).toBe(latestShuttlePublishedAt);
  expect(mocks.list).not.toHaveBeenCalled();
  expect(mocks.tracked).not.toHaveBeenCalled();
  expect(mocks.latestPublication).toHaveBeenCalledOnce();
  const withoutShuttleHistory = await GET(new Request(`${path}?view=workbench`));
  const initial = await withoutShuttleHistory.json();
  expect(initial.activePublishedAt).toBe("2026-11-30T00:00:00.000Z");
  expect(initial).not.toHaveProperty("latestShuttlePublishedAt");
});

it("validates paged filters and tracks explicit request IDs separately from the catalogue", async () => {
  mocks.page.mockResolvedValue({ section: "history", items: [], nextCursor: "scan-more" });
  mocks.tracked.mockResolvedValue([receipt]);
  const page = await GET(new Request(`${path}?section=history&date=2026-12-08&routeId=shuttle-1&publicationStatus=published&cursor=page-2`));
  expect(page.status).toBe(200);
  expect(await page.json()).toEqual({ section: "history", items: [], nextCursor: "scan-more" });
  expect(mocks.page).toHaveBeenCalledWith({ section: "history", date: "2026-12-08", routeId: "shuttle-1", publicationStatus: "published", cursor: "page-2" });
  expect((await GET(new Request(`${path}?section=history&date=2026-02-30`))).status).toBe(400);
  expect((await GET(new Request(`${path}?section=history&routeId=all`))).status).toBe(400);
  const tracked = await GET(new Request(`${path}?view=tracked&requestId=${receipt.id}&requestId=${receipt.id}`));
  expect(await tracked.json()).toEqual({ requests: [receipt] });
  expect(mocks.tracked).toHaveBeenCalledWith([receipt.id]);
  expect(mocks.active).not.toHaveBeenCalled();
});

it("returns the changed audit rows by distinct authorized request IDs without loading a cursor page", async () => {
  const audit = { id: "legacy-audit-id", requestId: receipt.id, verificationState: "superseded" };
  mocks.trackedHistory.mockResolvedValue([audit]);
  const byRequest = `${path}?view=history-summaries`;
  const response = await GET(new Request(`${byRequest}&requestId=${receipt.id}&requestId=${receipt.id}`));
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await response.json()).toEqual({ history: [audit] });
  expect(mocks.trackedHistory).toHaveBeenCalledWith([receipt.id]);
  expect((await GET(new Request(`${byRequest}&requestId=invalid%2Fid`))).status).toBe(400);
  const excess = Array.from({ length: 51 }, (_, index) => `&requestId=request-${index}`).join("");
  expect((await GET(new Request(byRequest + excess))).status).toBe(400);
  expect(mocks.trackedHistory).toHaveBeenCalledOnce();
  expect(mocks.page).not.toHaveBeenCalled();
});

it("shows ownership transfer only for a route with its first regular publication", async () => {
  mocks.active.mockResolvedValue({ ownershipRevision: 1, scheduleVersion: "base", active: { shuttleOwnership: { regularRouteIds: ["shuttle-2"] } } });
  mocks.change.mockReturnValue({ changes: [], issues: [], candidate: { regularRouteIds: ["shuttle-1", "shuttle-2"] } });
  const response = await post({ action: "preview", draft });
  expect((await response.json()).preview.firstRegularOwnershipRoutes).toEqual(["shuttle-1"]);
});

it("uses the authorized UID for a receipt lookup after a reload", async () => {
  const response = await GET(new Request(`${path}?idempotencyKey=${key}`));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ request: receipt });
  expect(mocks.lookup).toHaveBeenCalledWith("admin", key);
  expect(mocks.active).not.toHaveBeenCalled();
});

it("looks up the latest saved draft directly and returns null if it is gone", async () => {
  const item = { id: draft.id, revision: 3, draft, updatedAt: "2026-11-30T00:00:00.000Z" };
  mocks.draft.mockResolvedValueOnce(item).mockResolvedValueOnce(undefined);
  const get = () => GET(new Request(`${path}?draftId=${draft.id}`));
  const response = await get();
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await response.json()).toEqual({ item });
  expect(mocks.draft).toHaveBeenCalledWith(draft.id);

  const missing = await get();
  expect(missing.status).toBe(200);
  expect(await missing.json()).toEqual({ item: null });
  expect(mocks.active).not.toHaveBeenCalled();
  expect(mocks.list).not.toHaveBeenCalled();
});

it("validates a single draft ID before looking it up", async () => {
  const response = await GET(new Request(`${path}?draftId=invalid%2Fid`));
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ field: "draftId", code: "INVALID_INPUT" });
  expect(mocks.draft).not.toHaveBeenCalled();
});

it("returns a lost 202 receipt before rereading a changed active version and rejects key reuse with different content", async () => {
  const { preview } = await (await post({ action: "preview", draft })).json();
  const reviewed = { ...body, reviewFingerprint: preview.reviewFingerprint };
  expect((await post(reviewed)).status).toBe(202);
  const accepted = mocks.enqueue.mock.calls[0][0];
  mocks.active.mockClear().mockResolvedValue({ ownershipRevision: 2, scheduleVersion: "new-version" });
  mocks.lookupWithFingerprint.mockImplementation(async (_uid: string, _key: string, fingerprint: string) => {
    if (fingerprint !== accepted.fingerprint) throw new ShuttleAdminStoreError("요청 내용이 다릅니다.", 409, "REQUEST_KEY_CONFLICT");
    return receipt;
  });
  const retry = await post(reviewed);
  expect(retry.status).toBe(200);
  expect(await retry.json()).toEqual({ request: receipt });
  const conflict = await post({ ...reviewed, reason: "변경된 사유" });
  expect(conflict.status).toBe(409);
  expect(await conflict.json()).toMatchObject({ code: "REQUEST_KEY_CONFLICT" });
  expect(mocks.active).not.toHaveBeenCalled();
  expect(mocks.enqueue).toHaveBeenCalledTimes(1);
});

it("requires a new preview if the cancel scope changes between review and submission at KST midnight", async () => {
  const { buildShuttleAdminChange } = await vi.importActual<typeof import("@/lib/shuttle-admin")>("@/lib/shuttle-admin");
  mocks.change.mockImplementation(buildShuttleAdminChange);
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(new Date("2026-12-08T23:59:59+09:00"));
    mocks.active.mockResolvedValue({
      ...body, buses: testServiceData.buses, calendar: testServiceData.specialPeriods,
      holidays: { ...testServiceData.holidays, lastSuccessAt: new Date().toISOString() },
    });
    const id = "verified-final-fall-2026";
    const before = await post({ action: "preview", target: { kind: "cancel", id } });
    expect(before.status).toBe(200);
    const { preview } = await before.json();
    expect(preview.changes.map((row: { date: string }) => row.date)).toContain("2026-12-08");

    vi.setSystemTime(new Date("2026-12-09T00:00:00+09:00"));
    const submission = { action: "cancel", id, reason: body.reason, idempotencyKey: key,
      scheduleVersion: preview.scheduleVersion, ownershipRevision: preview.ownershipRevision };
    const stale = await post({ ...submission, reviewFingerprint: preview.reviewFingerprint });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ code: "REVIEW_CONFLICT" });
    expect(mocks.enqueue).not.toHaveBeenCalled();

    const { preview: latest } = await (await post({ action: "preview", target: { kind: "cancel", id } })).json();
    expect((await post({ ...submission, reviewFingerprint: latest.reviewFingerprint })).status).toBe(202);
    expect(mocks.enqueue.mock.lastCall?.[0].candidate.dates).toEqual(["2026-12-09", "2026-12-10", "2026-12-14"]);
  } finally {
    vi.useRealTimers();
  }
});

it("resolves only the authenticated admin's submission key through a same-origin write", async () => {
  const action = { action: "resolve-unreceived", idempotencyKey: key };
  mocks.resolveUnreceived.mockResolvedValue(null);
  expect((await post(action, "https://other.test")).status).toBe(403);
  expect(mocks.resolveUnreceived).not.toHaveBeenCalled();
  expect(await (await post(action)).json()).toEqual({ request: null });
  expect(mocks.resolveUnreceived).toHaveBeenCalledWith("admin", key);
  expect(mocks.enqueue).not.toHaveBeenCalled();
});

it("rechecks the holiday on every list read and applies official openings only to the announced route", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(new Date("2026-12-08T10:00:00+09:00"));
    const date = "2026-12-08";
    const id = "verified-final-fall-2026";
    const basis = {
      ...body, active: { manifest: { publishedAt: new Date().toISOString() } },
      buses: testServiceData.buses, calendar: testServiceData.specialPeriods,
      holidays: { ...testServiceData.holidays, lastSuccessAt: new Date().toISOString() },
    };
    const state = async () => {
      const response = await GET(new Request(path));
      expect(response.status).toBe(200);
      return (await response.json()).activeStatuses[id];
    };
    mocks.active.mockResolvedValue(basis);
    expect(await state()).toBe("active");
    mocks.active.mockResolvedValue({ ...basis, holidays: { ...basis.holidays, stale: true } });
    expect(await state()).toBe("unconfirmed");

    const schoolOpening = { date, routeId: "shuttle-0", times: ["10:30"],
      sourceUrl: "https://www.syu.ac.kr/school-life/school-bus/", verifiedAt: new Date().toISOString() };
    const holiday = { ...basis.holidays, holidays: [{ date, names: ["공휴일 검증"] }] };
    mocks.active.mockResolvedValue({ ...basis, calendar: { ...basis.calendar, serviceExceptions: [schoolOpening] }, holidays: holiday });
    expect(await state()).toBe("closed");
    mocks.active.mockResolvedValue({ ...basis, calendar: { ...basis.calendar, serviceExceptions: [{ ...schoolOpening, routeId: "shuttle-1" }] }, holidays: holiday });
    expect(await state()).toBe("exception");
  } finally {
    vi.useRealTimers();
  }
});

it("ends a regular workbench entry after its last actual weekday", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    const id = "weekday-profile";
    const weekdayBuses = testServiceData.buses.map(bus => bus.id === "shuttle-1" ? {
      ...bus, regularProfiles: [{ id, routeId: "shuttle-1", origin: "campus", season: "semester", dayGroup: "mondayToThursday",
        startDate: "2026-12-07", endDate: "2026-12-13", times: ["18:15"] }],
    } : bus);
    const state = async (date: string) => {
      vi.setSystemTime(new Date(date + "T10:00:00+09:00"));
      const refreshedAt = new Date().toISOString();
      mocks.active.mockResolvedValue({
        ...body, active: { manifest: { publishedAt: refreshedAt } },
        buses: weekdayBuses, calendar: testServiceData.specialPeriods,
        holidays: { ...testServiceData.holidays, lastSuccessAt: refreshedAt },
      });
      const response = await GET(new Request(`${path}?view=workbench`));
      expect(response.status).toBe(200);
      return (await response.json()).activeStatuses[id];
    };
    expect(await state("2026-12-10")).toBe("active");
    expect(await state("2026-12-11")).toBe("ended");
  } finally {
    vi.useRealTimers();
  }
});

it("requires same-origin JSON to withdraw and returns the persisted status or a claim conflict", async () => {
  const action = { action: "withdraw", id: receipt.id };
  expect((await post(action, "https://other.test")).status).toBe(403);
  expect(mocks.withdraw).not.toHaveBeenCalled();
  mocks.withdraw.mockResolvedValueOnce({ ...receipt, state: "withdrawn" });
  const result = await post(action);
  expect(await result.json()).toEqual({ request: { ...receipt, state: "withdrawn" } });
  expect(mocks.withdraw).toHaveBeenCalledWith({ id: receipt.id, uid: "admin" });
  mocks.withdraw.mockRejectedValueOnce(new ShuttleAdminStoreError("작업자가 이미 인수했습니다.", 409, "REQUEST_NOT_QUEUED"));
  const conflict = await post(action);
  expect(conflict.status).toBe(409);
  expect(await conflict.json()).toMatchObject({ code: "REQUEST_NOT_QUEUED" });
});
