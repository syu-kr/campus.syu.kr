import { webcrypto } from "node:crypto";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { User } from "firebase/auth";
import { afterEach, expect, it, vi } from "vitest";
import type { ShuttleAdminDraft, ShuttleAdminHistory, ShuttleAdminPreview, ShuttleAdminRecordPage, ShuttleAdminRequestSummary, ShuttleAdminResponse, StoredShuttleDraft } from "@/types/shuttle-admin";
import { ShuttleScheduleManager } from "./ShuttleScheduleManager";

const endpoint = "/api/admin/shuttle-schedules";
const user = { uid: "operator", getIdToken: vi.fn(async () => "admin-token") } as unknown as User;
const special: ShuttleAdminDraft = {
  id: "finals", kind: "special", name: "기말고사 증편", sourceUrl: "https://school.test/finals",
  rows: [{ id: "finals-row", routeId: "shuttle-1", dates: ["2026-12-08"], mode: "add", times: ["18:40"] }],
};
const preview: ShuttleAdminPreview = {
  scheduleVersion: "preview-version", ownershipRevision: 4, reviewFingerprint: "a".repeat(64), issues: [],
  changes: [{ routeId: "shuttle-1", origin: "campus", date: "2026-12-08", before: ["18:15"], after: ["18:15", "18:40", "19:00"] }],
};
const created = "2026-11-30T00:00:00.000Z";
const summary: ShuttleAdminRequestSummary = {
  id: "publication-1", state: "queued", kind: "publish", reason: "학생처 공지 확인", actorUid: user.uid,
  createdAt: created, dates: ["2026-12-08"], routeIds: ["shuttle-1"],
};
const catalogue: ShuttleAdminResponse = {
  scheduleVersion: "current-version", publishingEnabled: true, activeDrafts: [], requests: [], history: [],
  drafts: [{ id: special.id, draft: special, revision: 1, updatedAt: created }],
};

function mockApi(data: ShuttleAdminResponse, handle: (payload: Record<string, unknown>) => Response, readDraft?: (id: string) => StoredShuttleDraft | Response | null,
  readRecords?: { page?: (params: URLSearchParams) => ShuttleAdminRecordPage | undefined; tracked?: (ids: string[]) => ShuttleAdminRequestSummary[];
    historySummaries?: (ids: string[]) => ShuttleAdminHistory[] }) {
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    expect(init?.headers).toMatchObject({ Authorization: "Bearer admin-token" });
    const path = new URL(url, "https://campus.test");
    expect(path.pathname).toBe(endpoint);
    if (init?.method === "GET") {
      const draftId = path.searchParams.get("draftId");
      if (draftId) {
        const item = readDraft ? readDraft(draftId) : data.drafts.find(draft => draft.id === draftId) ?? null;
        return item instanceof Response ? item : Response.json({ item });
      }
      if (path.searchParams.has("idempotencyKey")) return Response.json({ request: null });
      if (path.searchParams.get("view") === "tracked") return Response.json({ requests: readRecords?.tracked?.(path.searchParams.getAll("requestId")) ?? data.requests });
      if (path.searchParams.get("view") === "history-summaries") {
        return Response.json({ history: readRecords?.historySummaries?.(path.searchParams.getAll("requestId")) ?? [] });
      }
      const section = path.searchParams.get("section");
      if (section === "drafts" || section === "history" || section === "requests") {
        return Response.json(readRecords?.page?.(path.searchParams) ?? { section, items: data[section], nextCursor: null });
      }
      return Response.json({ ...data, drafts: [], history: [], requests: [] });
    }
    return handle(JSON.parse(String(init?.body)));
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

function renderManager() {
  return render(<ShuttleScheduleManager user={user} active onAccessLost={vi.fn()} />);
}

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); sessionStorage.clear(); });

it("shows the same delayed request for manual processing and clears the warning when claimed", async () => {
  const id = "b".repeat(64);
  const data: ShuttleAdminResponse = { ...catalogue, manualWorkflowAvailable: true, requests: [{ ...summary, id, queueDelayed: true }] };
  const fetcher = mockApi(data, () => { throw new Error("Expected only GET"); });
  renderManager();
  expect(await screen.findByText(/10분 이상 대기 중/)).toBeVisible();
  expect(screen.getByText(id)).toBeVisible();
  expect(screen.getByRole("link", { name: "GitHub 발행 워크플로 열기" })).toHaveAttribute("href",
    "https://github.com/syu-kr/campus.syu.kr/actions/workflows/publish-shuttle-admin.yml");
  expect(screen.getByText(/비우면 전체 대기열/)).toBeVisible();
  data.requests = [{ ...summary, id, state: "processing" }];
  fireEvent.click(screen.getByRole("button", { name: "목록 다시 불러오기" }));
  await waitFor(() => expect(screen.queryByText(/10분 이상 대기 중/)).not.toBeInTheDocument());
  expect(fetcher.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
});

it("keeps production workflow guidance out of other environments", async () => {
  mockApi({ ...catalogue, manualWorkflowAvailable: false, requests: [{ ...summary, queueDelayed: true }] },
    () => { throw new Error("Expected only GET"); });
  renderManager();
  expect(await screen.findByText(/10분 이상 대기 중/)).toBeVisible();
  expect(screen.queryByRole("link", { name: "GitHub 발행 워크플로 열기" })).not.toBeInTheDocument();
});

it("saves nonconsecutive dates and previews the saved draft, then retries a lost receipt with the same key", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const data = { ...catalogue };
  const submitted: Record<string, unknown>[] = [];
  mockApi(data, payload => {
    submitted.push(payload);
    if (payload.action === "save-draft") {
      const item = { ...catalogue.drafts[0], draft: payload.draft as ShuttleAdminDraft, revision: 2 };
      data.drafts = [item];
      return Response.json({ item });
    }
    if (payload.action === "preview") return Response.json({ preview });
    if (submitted.filter(call => call.action === "publish").length === 1) throw new Error("Connection closed after 202");
    return Response.json({ request: summary });
  });
  renderManager();

  const hint = await screen.findByText(/목록에서 초안이나 게시 시간표를 열거나/);
  expect(hint).toHaveClass("admin-dashboard-help", "text-sm");
  fireEvent.click(await screen.findByRole("button", { name: /기말고사 증편/ }));
  await waitFor(() => expect(hint).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: "운행 날짜 추가" }));
  const addedDate = screen.getByLabelText("운행 날짜 2 (KST)");
  await waitFor(() => expect(addedDate).toHaveFocus());
  fireEvent.change(addedDate, { target: { value: "2026-12-14" } });
  fireEvent.change(screen.getByLabelText("출발 시각"), { target: { value: "18:40,\n19:00" } });
  fireEvent.click(screen.getByRole("button", { name: "초안 저장" }));
  expect(await within(screen.getByRole("button", { name: "초안 저장" }).closest("form")!).findByRole("status")).toHaveTextContent("초안을 저장했습니다.");
  expect(submitted[0]).toMatchObject({
    action: "save-draft", expectedRevision: 1,
    draft: { rows: [{ dates: ["2026-12-08", "2026-12-14"], times: ["18:40", "19:00"] }] },
  });

  await waitFor(() => expect(screen.getByRole("button", { name: "비교 미리보기" })).toBeEnabled());
  const trigger = screen.getByRole("button", { name: "비교 미리보기" });
  fireEvent.click(trigger);
  const dialog = await screen.findByRole("dialog", { name: "발행 미리보기" });
  expect(within(dialog).getByText("변경 후 첫차 18:15 · 막차 19:00")).toBeVisible();
  expect(within(dialog).getByRole("link", { name: "공지 원문 보기" })).toHaveAttribute("href", special.sourceUrl);
  fireEvent.change(within(dialog).getByLabelText("변경 사유"), { target: { value: summary.reason } });
  fireEvent.click(within(dialog).getByRole("button", { name: "발행 요청" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("접수 여부");
  expect(within(dialog).getByLabelText("변경 사유")).toBeDisabled();

  // The catalogue can advance while the browser is checking the existing request.
  data.scheduleVersion = "subsequent-version";
  fireEvent.click(within(dialog).getByRole("button", { name: "같은 요청으로 접수 확인" }));
  expect(await screen.findByText("요청 publication-1 · 발행 대기")).toBeVisible();
  await waitFor(() => expect(trigger).toHaveFocus());
  const publishes = submitted.filter(call => call.action === "publish");
  expect(publishes).toHaveLength(2);
  expect(publishes[0]).toMatchObject({ id: special.id, expectedRevision: 2, scheduleVersion: "preview-version", ownershipRevision: 4,
    reviewFingerprint: preview.reviewFingerprint, reason: summary.reason, idempotencyKey: expect.any(String) });
  expect(publishes[1]).toEqual(publishes[0]);
});

it("closes the previous unreceived key after reload and permits a new reviewed request", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const data = { ...catalogue };
  let activePreview = preview;
  const published: Record<string, unknown>[] = [];
  const resolutions: Record<string, unknown>[] = [];
  mockApi(data, payload => {
    if (payload.action === "preview") return Response.json({ preview: activePreview });
    if (payload.action === "resolve-unreceived") {
      resolutions.push(payload);
      return Response.json({ request: null });
    }
    published.push(payload);
    if (published.length === 1) throw new Error("POST could not reach the server");
    return Response.json({ request: summary });
  });
  const openReview = async () => {
    fireEvent.click(screen.getByRole("button", { name: "비교 미리보기" }));
    const dialog = await screen.findByRole("dialog", { name: "발행 미리보기" });
    fireEvent.change(within(dialog).getByLabelText("변경 사유"), { target: { value: summary.reason } });
    return dialog;
  };
  const first = renderManager();
  fireEvent.click(await screen.findByRole("button", { name: /기말고사 증편/ }));
  const firstReview = await openReview();
  fireEvent.click(within(firstReview).getByRole("button", { name: "발행 요청" }));
  expect(await within(firstReview).findByRole("alert")).toHaveTextContent("접수 여부");
  first.unmount();

  activePreview = { ...preview, scheduleVersion: "next-version", reviewFingerprint: "b".repeat(64) };
  data.scheduleVersion = "next-version";
  renderManager();
  fireEvent.click(await screen.findByRole("button", { name: /기말고사 증편/ }));
  const newReview = await openReview();
  fireEvent.click(within(newReview).getByRole("button", { name: "발행 요청" }));
  expect(await within(newReview).findByRole("alert")).toHaveTextContent("이전에 제출한 요청");
  expect(published).toHaveLength(1);

  fireEvent.click(within(newReview).getByRole("button", { name: "이전 요청 확인 후 정리" }));
  expect(await screen.findByText(/접수되지 않은 요청을 종료했습니다/)).toBeVisible();
  expect(resolutions).toEqual([{ action: "resolve-unreceived", idempotencyKey: published[0].idempotencyKey }]);

  const verified = await openReview();
  fireEvent.click(within(verified).getByRole("button", { name: "발행 요청" }));
  expect(await screen.findByText("요청 publication-1 · 발행 대기")).toBeVisible();
  expect(published[1].idempotencyKey).not.toBe(published[0].idempotencyKey);
  expect(published[1]).toMatchObject({ scheduleVersion: activePreview.scheduleVersion, reviewFingerprint: activePreview.reviewFingerprint });
});

it("updates the operating status while no publications are pending and when the page regains focus", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  const data: ShuttleAdminResponse = { ...catalogue, drafts: [], activeDrafts: [special], activeStatuses: { [special.id]: "active" } };
  mockApi(data, () => { throw new Error("Expected only background GET"); });
  const view = renderManager();
  expect(await screen.findByText("적용 중")).toBeVisible();

  data.activeStatuses = { [special.id]: "closed" };
  await act(async () => { await vi.advanceTimersByTimeAsync(45_000); });
  expect(await screen.findByText("운휴")).toBeVisible();

  data.activeStatuses = { [special.id]: "unconfirmed" };
  fireEvent(window, new Event("focus"));
  expect(await screen.findByText("운행 미확인")).toBeVisible();
  view.unmount();
});

it("retains typed regular hours and restricts origin choices to those supported by the season", async () => {
  const submitted: Record<string, unknown>[] = [];
  mockApi(catalogue, payload => {
    submitted.push(payload);
    return Response.json({ preview: { ...preview, changes: [] } });
  });
  renderManager();
  fireEvent.click(await screen.findByRole("button", { name: "새 정규 시간표" }));
  const title = screen.getByLabelText("한국어 제목");
  fireEvent.change(title, { target: { value: "별내역 정규" } });
  fireEvent.click(screen.getByRole("button", { name: "새 특별운행" }));
  const confirm = screen.getByRole("dialog", { name: "저장하지 않은 변경 사항" });
  fireEvent.keyDown(within(confirm).getByRole("button", { name: "계속 편집" }), { key: "Escape" });
  expect(title).toHaveValue("별내역 정규");

  fireEvent.change(screen.getByLabelText("노선", { selector: "select" }), { target: { value: "shuttle-2" } });
  const origin = screen.getByLabelText("출발지");
  fireEvent.change(origin, { target: { value: "byeollae" } });
  expect(origin).toHaveValue("byeollae");
  fireEvent.change(screen.getByLabelText("운행 시즌"), { target: { value: "vacation" } });
  expect(origin).toHaveValue("campus");
  expect(within(origin).queryByRole("option", { name: "별내역 출발" })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("요일 분류"), { target: { value: "friday" } });
  fireEvent.change(screen.getByLabelText("적용 시작일 (KST)"), { target: { value: "2026-12-15" } });
  fireEvent.change(screen.getByLabelText("적용 종료일 (KST)"), { target: { value: "2027-01-12" } });
  fireEvent.change(screen.getByLabelText("출발 시각"), { target: { value: "17:10" } });
  fireEvent.click(screen.getByRole("button", { name: "비교 미리보기" }));
  const dialog = await screen.findByRole("dialog", { name: "발행 미리보기" });
  expect(within(dialog).getByRole("button", { name: "발행 요청" })).toBeDisabled();
  expect(submitted[0]).toMatchObject({
    action: "preview",
    draft: { kind: "regular", profiles: [{ routeId: "shuttle-2", origin: "campus", season: "vacation", dayGroup: "friday", startDate: "2026-12-15", endDate: "2027-01-12", times: ["17:10"] }] },
  });
});

it("opens a legacy departure list as an unsaved regular draft with empty effective dates", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const data: ShuttleAdminResponse = { ...catalogue, legacyRegular: [
    { id: "seokgye-legacy", routeId: "shuttle-1", origin: "campus", season: "semester", dayGroup: "mondayToThursday", times: ["12:00", "18:15"] },
  ] };
  mockApi(data, () => { throw new Error("Opening a local draft must not submit a write"); });
  renderManager();
  fireEvent.click(await screen.findByText("정규 기준표", { selector: "summary", exact: false }));
  fireEvent.click(screen.getByText("석계역", { selector: "summary", exact: false }));
  fireEvent.click(screen.getByRole("button", { name: "편성 초안으로 복사" }));
  expect(screen.getByLabelText("출발 시각")).toHaveValue("12:00\n18:15");
  expect(screen.getByLabelText("출발지")).toHaveValue("campus");
  expect(screen.getByLabelText("적용 시작일 (KST)")).toHaveValue("");
  expect(screen.getByLabelText("적용 종료일 (KST)")).toHaveValue("");
});

it("uses the actual revision of a draft outside the visible page when a published timetable is selected", async () => {
  const source = { ...special, name: "현재 게시 시간표" };
  const data: ShuttleAdminResponse = { ...catalogue, drafts: [], activeDrafts: [source], activeStatuses: { [source.id]: "scheduled" } };
  const outsidePage = { ...catalogue.drafts[0], revision: 41 };
  const readDraft = vi.fn(() => outsidePage);
  const writes: Record<string, unknown>[] = [];
  mockApi(data, payload => {
    writes.push(payload);
    return Response.json({ item: { ...outsidePage, revision: 42, draft: payload.draft } });
  }, readDraft);
  renderManager();
  fireEvent.click(await screen.findByRole("button", { name: /현재 게시 시간표/ }));
  await waitFor(() => expect(screen.getByLabelText("한국어 제목")).toHaveValue(source.name));
  expect(readDraft).toHaveBeenCalledWith(source.id);
  fireEvent.click(screen.getByRole("button", { name: "초안 저장" }));
  await waitFor(() => expect(writes[0]).toMatchObject({ action: "save-draft", expectedRevision: 41 }));
});

it("shows a published draft lookup failure beside its list button and retains the current draft", async () => {
  const source = { ...special, name: "현재 게시 시간표" };
  const data = { ...catalogue, activeDrafts: [source], activeStatuses: { [source.id]: "scheduled" } } satisfies ShuttleAdminResponse;
  const readDraft = vi.fn<(id: string) => Response | null>()
    .mockReturnValueOnce(Response.json({ error: "게시 시간표 초안을 불러오지 못했습니다." }, { status: 500 }))
    .mockReturnValue(null);
  mockApi(data, () => { throw new Error("Expected only GET"); }, readDraft);
  renderManager();
  fireEvent.click(await screen.findByRole("button", { name: "새 정규 시간표" }));
  fireEvent.change(screen.getByLabelText("한국어 제목"), { target: { value: "저장되지 않은 규칙" } });
  fireEvent.click(screen.getByRole("button", { name: "목록으로" }));
  const button = screen.getByRole("button", { name: /현재 게시 시간표/ });
  fireEvent.click(button);
  const list = screen.getByRole("complementary", { name: "셔틀 시간표 목록" });
  const error = await within(list).findByRole("alert");
  expect(error).toHaveTextContent("게시 시간표 초안을 불러오지 못했습니다.");
  expect(button).toHaveAccessibleDescription("게시 시간표 초안을 불러오지 못했습니다.");
  expect(screen.getByLabelText("한국어 제목")).toHaveValue("저장되지 않은 규칙");

  fireEvent.click(button);
  const dialog = await screen.findByRole("dialog", { name: "저장하지 않은 변경 사항" });
  fireEvent.click(within(dialog).getByRole("button", { name: "계속 편집" }));
  expect(screen.getByLabelText("한국어 제목")).toHaveValue("저장되지 않은 규칙");
  expect(within(list).queryByRole("alert")).not.toBeInTheDocument();
});

it("refreshes the open filtered history after a tracked request settles without dropping archive rows or its cursor", async () => {
  const request = { ...summary, state: "verifying", scheduleVersion: catalogue.scheduleVersion } satisfies ShuttleAdminRequestSummary;
  const data = { ...catalogue, requests: [request] } satisfies ShuttleAdminResponse;
  const recent: ShuttleAdminHistory = {
    ...summary, id: "new-history", requestId: summary.id, reason: "새 발행 이력", verificationState: "published",
    previousScheduleVersion: "old", scheduleVersion: request.scheduleVersion, snapshotVersion: "snapshot",
  };
  const archived = { ...recent, id: "archived", requestId: "previous", reason: "기존 보관 이력" };
  const older = { ...recent, id: "older", requestId: "older", reason: "가장 오래된 이력" };
  let published = false;
  mockApi(data, () => { throw new Error("Expected only GET"); }, undefined, {
    tracked: () => [published ? { ...request, state: "published" } : request],
    page: params => {
      if (params.get("section") !== "history") return;
      const cursor = params.get("cursor");
      if (cursor === "first") return { section: "history", items: [archived], nextCursor: "older" };
      if (cursor === "older") return { section: "history", items: [older], nextCursor: null };
      return { section: "history", items: published ? [recent] : [], nextCursor: "first" };
    },
  });
  renderManager();
  fireEvent.click(await screen.findByRole("tab", { name: "발행 이력" }));
  fireEvent.change(screen.getByLabelText("발행 상태 필터"), { target: { value: "published" } });
  const loadArchive = await screen.findByRole("button", { name: "더 보기" });
  await act(async () => { fireEvent.click(loadArchive); });
  expect(screen.getByText(archived.reason)).toBeVisible();

  published = true;
  await act(async () => { fireEvent(window, new Event("focus")); });
  expect(screen.getByText(recent.reason)).toBeVisible();
  expect(screen.getByText(archived.reason)).toBeVisible();
  const loadOlder = screen.getByRole("button", { name: "더 보기" });
  await act(async () => { fireEvent.click(loadOlder); });
  expect(screen.getByText(older.reason)).toBeVisible();
  expect(screen.getByText(recent.reason)).toBeVisible();
});

it("polls active IDs read from request pages even when discovery does not return them", async () => {
  const tracked = vi.fn<(ids: string[]) => ShuttleAdminRequestSummary[]>()
    .mockImplementation(ids => ids.includes(summary.id) ? [{ ...summary, state: "published" }] : []);
  mockApi({ ...catalogue, requests: [summary] }, () => { throw new Error("Expected only GET"); }, undefined, { tracked });
  renderManager();
  fireEvent.click(await screen.findByRole("tab", { name: "발행 요청" }));
  const completed = await screen.findByRole("list", { name: "완료된 요청 목록" });
  expect(within(completed).getByText(summary.reason)).toBeVisible();
  expect(within(completed).getByText("발행 · 발행 완료")).toBeVisible();
  expect(tracked).toHaveBeenCalledWith([summary.id]);
});

it.each(["all", "failed"])("reconciles an external retry that completes between polls under the %s filter", async filter => {
  const failed = { ...summary, state: "failed", error: "이전 발행 실패" } satisfies ShuttleAdminRequestSummary;
  const published = { ...summary, state: "published", scheduleVersion: "retried-version" } satisfies ShuttleAdminRequestSummary;
  let settled = false;
  const tracked = vi.fn((ids: string[]) => {
    if (!settled) return [failed];
    if (!ids.includes(failed.id)) return [];
    return [filter === "failed" ? published : failed];
  });
  mockApi(catalogue, () => { throw new Error("Expected only GET"); }, undefined, {
    tracked,
    page: params => {
      if (params.get("section") !== "requests") return;
      const items = !settled ? [failed] : params.get("publicationStatus") === "failed" ? [] : [published];
      return { section: "requests", items, nextCursor: null };
    },
  });
  renderManager();
  fireEvent.click(await screen.findByRole("tab", { name: "발행 요청" }));
  if (filter === "failed") fireEvent.change(screen.getByLabelText("발행 상태 필터"), { target: { value: "failed" } });
  expect(await screen.findByRole("button", { name: "같은 요청 재시도" })).toBeVisible();
  settled = true;
  fireEvent.click(screen.getByRole("button", { name: "목록 다시 불러오기" }));
  if (filter === "failed") expect(await screen.findByText("조건에 맞는 발행 요청이 없습니다.")).toBeVisible();
  else expect(await screen.findByText("발행 · 발행 완료")).toBeVisible();
  expect(tracked).toHaveBeenCalledWith([failed.id]);
  expect(screen.queryByRole("button", { name: "같은 요청 재시도" })).not.toBeInTheDocument();
});

it("inserts an older history row that becomes eligible behind the loaded tail without rescanning pages", async () => {
  const delayed = { ...summary, state: "delayed", scheduleVersion: catalogue.scheduleVersion } satisfies ShuttleAdminRequestSummary;
  const settled = { ...delayed, state: "superseded" } satisfies ShuttleAdminRequestSummary;
  const row: ShuttleAdminHistory = {
    ...summary, id: "old-recently-settled", requestId: summary.id, reason: "새로 대체 처리된 이전 이력", verificationState: "superseded",
    previousScheduleVersion: "older", scheduleVersion: catalogue.scheduleVersion, snapshotVersion: "snapshot",
  };
  const archive = { ...row, id: "archive", requestId: "archive-request", reason: "기존에 읽은 이전 이력", createdAt: "2026-11-29T00:00:00.000Z" };
  const head = { ...row, id: "head", requestId: "head-request", reason: "이력 첫 페이지", createdAt: "2026-12-01T00:00:00.000Z" };
  let complete = false;
  const historySummaries = vi.fn((ids: string[]) => complete && ids.includes(row.requestId) ? [row] : []);
  const page = vi.fn((params: URLSearchParams): ShuttleAdminRecordPage | undefined => {
    if (params.get("section") !== "history" || params.get("publicationStatus") !== "superseded") return;
    if (params.get("cursor") === "tail") return { section: "history", items: [archive], nextCursor: null };
    return { section: "history", items: [head], nextCursor: "tail" };
  });
  mockApi(catalogue, () => { throw new Error("Expected only GET"); }, undefined, {
    tracked: ids => complete ? (ids.includes(summary.id) ? [settled] : []) : [delayed],
    page, historySummaries,
  });
  renderManager();
  fireEvent.click(await screen.findByRole("tab", { name: "발행 이력" }));
  fireEvent.change(screen.getByLabelText("발행 상태 필터"), { target: { value: "superseded" } });
  fireEvent.click(await screen.findByRole("button", { name: "더 보기" }));
  expect(await screen.findByText(archive.reason)).toBeVisible();
  expect(screen.queryByText(row.reason)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "더 보기" })).not.toBeInTheDocument();

  complete = true;
  fireEvent(window, new Event("focus"));
  const inserted = await screen.findByText(row.reason);
  expect(historySummaries).toHaveBeenCalledWith([row.requestId]);
  expect(screen.getByText(head.reason).compareDocumentPosition(inserted)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(inserted.compareDocumentPosition(screen.getByText(archive.reason))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(page.mock.calls.filter(([params]) => params.has("cursor"))).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "더 보기" })).not.toBeInTheDocument();
});

it("watches active IDs from history pages and drops rows that no longer match the verification filter", async () => {
  const entry: ShuttleAdminHistory = {
    ...summary, id: "history-verification", requestId: summary.id, reason: "공개 확인 이력",
    previousScheduleVersion: "old", scheduleVersion: catalogue.scheduleVersion, snapshotVersion: "snapshot",
    verificationState: "verifying",
  };
  const server: { state: "verifying" | "delayed" } = { state: "verifying" };
  const tracked = vi.fn<(ids: string[]) => ShuttleAdminRequestSummary[]>()
    .mockImplementation(ids => ids.includes(summary.id) ? [{ ...summary, state: server.state, scheduleVersion: entry.scheduleVersion }] : []);
  mockApi(catalogue, () => { throw new Error("Expected only GET"); }, undefined, {
    tracked,
    page: params => {
      if (params.get("section") !== "history") return;
      const filter = params.get("publicationStatus");
      const items = filter === null || filter === server.state ? [{ ...entry, verificationState: server.state }] : [];
      return { section: "history", items, nextCursor: null };
    },
  });
  renderManager();
  fireEvent.click(await screen.findByRole("tab", { name: "발행 이력" }));
  const filter = screen.getByLabelText("발행 상태 필터");
  fireEvent.change(filter, { target: { value: "verifying" } });
  expect(await screen.findByText(entry.reason)).toBeVisible();
  await waitFor(() => expect(tracked).toHaveBeenCalledWith([summary.id]));

  server.state = "delayed";
  fireEvent(window, new Event("focus"));
  expect(await screen.findByText("조건에 맞는 발행 이력이 없습니다.")).toBeVisible();
  expect(screen.queryByText(entry.reason)).not.toBeInTheDocument();
  fireEvent.change(filter, { target: { value: "delayed" } });
  const row = (await screen.findByText(entry.reason)).closest("li")!;
  expect(within(row).getByText("공개 확인 지연")).toBeVisible();
});

it("displays the latest shuttle publication instead of the global snapshot time", async () => {
  const data: ShuttleAdminResponse = { ...catalogue, activePublishedAt: "2026-12-02T06:30:00.000Z" };
  mockApi(data, () => { throw new Error("Expected only GET"); });
  renderManager();
  await screen.findByText(catalogue.scheduleVersion);
  expect(screen.queryByText(/최근 셔틀 발행/)).not.toBeInTheDocument();
  data.latestShuttlePublishedAt = created;
  fireEvent(window, new Event("focus"));
  const timestamp = await screen.findByText(/최근 셔틀 발행/);
  expect(timestamp.querySelector("time")).toHaveAttribute("datetime", created);
});

it("keeps draft input and links an invalid time response back to its row", async () => {
  mockApi(catalogue, () => Response.json({ code: "INVALID_INPUT", rowId: "finals-row", field: "times", error: "출발 시각을 확인해 주세요." }, { status: 400 }));
  renderManager();
  fireEvent.click(await screen.findByRole("button", { name: /기말고사 증편/ }));
  const time = screen.getByLabelText("출발 시각");
  fireEvent.change(time, { target: { value: "24:00" } });
  fireEvent.click(screen.getByRole("button", { name: "비교 미리보기" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("출발 시각을 확인해 주세요.");
  expect(time).toHaveValue("24:00");
  expect(time).toHaveAttribute("aria-invalid", "true");
  fireEvent.click(screen.getByRole("button", { name: "입력으로 이동" }));
  await waitFor(() => expect(time).toHaveFocus());
});

it("requires saving before publishing the preview of a published timetable with a different stored draft", async () => {
  const data: ShuttleAdminResponse = {
    ...catalogue,
    activeDrafts: [{ ...special, name: "현재 게시 시간표" }],
    activeStatuses: { [special.id]: "scheduled" },
  };
  const submitted: Record<string, unknown>[] = [];
  mockApi(data, payload => {
    submitted.push(payload);
    return Response.json({ preview });
  });
  renderManager();
  const published = await screen.findByRole("button", { name: /현재 게시 시간표/ });
  fireEvent.click(published);
  await waitFor(() => expect(published).toHaveAttribute("aria-pressed", "true"));
  expect(await screen.findByRole("button", { name: /기말고사 증편/ })).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByRole("button", { name: "초안 삭제" })).not.toBeInTheDocument();
  expect(screen.getByLabelText("한국어 제목")).toHaveValue("현재 게시 시간표");
  const trigger = screen.getByRole("button", { name: "비교 미리보기" });
  fireEvent.click(trigger);
  const dialog = await screen.findByRole("dialog", { name: "발행 미리보기" });
  expect(within(dialog).getByText("초안을 저장한 뒤 다시 미리보기 하세요.")).toBeVisible();
  expect(within(dialog).getByLabelText("변경 사유")).toBeDisabled();
  expect(submitted).toHaveLength(1);
  expect(submitted[0]).toMatchObject({ action: "preview", draft: { name: "현재 게시 시간표" } });
  const closeButton = within(dialog).getByRole("button", { name: "모달 닫기" });
  await waitFor(() => {
    expect(closeButton).toHaveFocus();
    expect(within(dialog).getByRole("button", { name: "검토 닫기" })).toBeEnabled();
  });
  fireEvent.keyDown(closeButton, { key: "Escape" });
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  await waitFor(() => expect(trigger).toHaveFocus());
  const draft = screen.getByRole("button", { name: /기말고사 증편/ });
  fireEvent.click(draft);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(draft).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "초안 삭제" })).toBeEnabled();
  fireEvent.click(published);
  await waitFor(() => expect(published).toHaveAttribute("aria-pressed", "true"));
  fireEvent.change(screen.getByLabelText("한국어 제목"), { target: { value: "아직 저장하지 않은 제목" } });
  fireEvent.click(draft);
  expect(screen.getByRole("dialog", { name: "저장하지 않은 변경 사항" })).toBeVisible();
});

it.each(["keep", "load", "missing"] as const)("reviews the latest draft before resolving a conflict (%s)", async outcome => {
  vi.stubGlobal("crypto", webcrypto);
  const latest = outcome === "missing" ? null : {
    ...catalogue.drafts[0], revision: 2, draft: { ...special, name: "다른 관리자의 최신 제목" },
  };
  const attempts: Record<string, unknown>[] = [];
  const readDraft = vi.fn(() => latest);
  mockApi(catalogue, payload => {
    attempts.push(payload);
    return Response.json({ code: "DRAFT_CONFLICT", error: "초안이 이미 변경되었습니다." }, { status: 409 });
  }, readDraft);
  renderManager();
  fireEvent.click(await screen.findByRole("button", { name: /기말고사 증편/ }));
  fireEvent.change(screen.getByLabelText("한국어 제목"), { target: { value: "내가 작성한 제목" } });
  const save = screen.getByRole("button", { name: "초안 저장" });
  fireEvent.click(save);
  const compare = await screen.findByRole("button", { name: "최신 초안과 비교" });
  expect(save).toBeDisabled();
  fireEvent.click(compare);
  const dialog = await screen.findByRole("dialog", { name: "최신 초안과 내 작성본 비교" });
  expect(readDraft).toHaveBeenCalledWith(special.id);
  expect(within(dialog).getByText("내가 작성한 제목")).toBeVisible();
  expect(within(dialog).getByText(latest ? "다른 관리자의 최신 제목" : "저장된 초안이 없습니다.")).toBeVisible();
  const decision = outcome === "keep" ? "내 작성본 유지" : outcome === "load" ? "최신 초안 불러오기" : "새 초안으로 계속";
  fireEvent.click(within(dialog).getByRole("button", { name: decision }));
  expect(screen.getByLabelText("한국어 제목")).toHaveValue(outcome === "load" ? latest?.draft.name : "내가 작성한 제목");
  expect(attempts).toHaveLength(1);
  if (outcome === "load") return;
  fireEvent.click(save);
  await waitFor(() => expect(attempts).toHaveLength(2));
  expect(attempts[1]).toMatchObject({
    action: "save-draft", expectedRevision: latest?.revision ?? 0, draft: { name: "내가 작성한 제목" },
  });
  if (!latest) {
    expect(attempts[1]).not.toMatchObject({ draft: { id: special.id } });
    const copied = attempts[1].draft as Extract<ShuttleAdminDraft, { kind: "special" }>;
    expect(copied.rows[0].id).not.toBe(special.rows[0].id);
  }
});

it("requires confirmation before withdrawing a queued request and shows the new durable result", async () => {
  const data = { ...catalogue, requests: [summary] };
  const submitted: Record<string, unknown>[] = [];
  mockApi(data, payload => {
    submitted.push(payload);
    const request = { ...summary, state: "withdrawn" as const };
    data.requests = [request];
    return Response.json({ request });
  });
  renderManager();
  fireEvent.click(await screen.findByText("발행 요청", { exact: true }));
  fireEvent.click(await screen.findByRole("button", { name: "발행 요청 철회" }));
  expect(submitted).toEqual([]);
  const dialog = screen.getByRole("dialog", { name: "대기 중인 발행 요청 철회" });
  fireEvent.click(within(dialog).getByRole("button", { name: "철회 확인" }));
  expect(await screen.findByText("요청 publication-1 · 발행 요청 철회")).toBeVisible();
  expect(submitted).toEqual([{ action: "withdraw", id: summary.id }]);
  await waitFor(() => expect(screen.queryByRole("button", { name: "발행 요청 철회" })).not.toBeInTheDocument());
});
