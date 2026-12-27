import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { PUBLIC_HOLIDAY_SOURCE_URL } from "@/lib/public-holidays";
import type { ShuttleAdminDraft, ShuttleAdminHistory, ShuttleAdminRecordPage, ShuttleAdminRecordQuery, ShuttleAdminRequestSummary, ShuttleAdminResponse } from "@/types/shuttle-admin";
import { ShuttleScheduleRecords } from "./ShuttleScheduleRecords";

const createdAt = "2026-11-30T00:00:00.000Z";
const routes = ["shuttle-0", "shuttle-1"];
const dates = ["2026-12-08", "2026-12-09"];
const pairs = [{ routeId: routes[0], date: dates[0] }, { routeId: routes[1], date: dates[1] }];
const scope = { dates, routeIds: routes, routeDates: pairs };
const queued: ShuttleAdminRequestSummary = {
  id: "queued", kind: "publish", state: "queued", reason: "두 노선 요청", actorUid: "tester", createdAt, ...scope,
};
const history: ShuttleAdminHistory = {
  id: "history", requestId: "prior", kind: "publish", reason: "두 노선 이력", actorUid: "tester", createdAt,
  previousScheduleVersion: "older", scheduleVersion: "newer", snapshotVersion: "snapshot", verificationState: "published", ...scope,
};
const data: ShuttleAdminResponse = {
  scheduleVersion: "example", publishingEnabled: true, drafts: [], activeDrafts: [], requests: [], history: [],
};
const handlers = { onSelect: vi.fn(), onReview: vi.fn(), onRetry: vi.fn(), onWithdraw: vi.fn() };

it("offers the existing retry action only for the queued request whose delivery was rejected", () => {
  const onRetry = vi.fn();
  const exhausted = { ...queued, id: "exhausted", dispatchRetryable: true };
  render(<ShuttleScheduleRecords data={{ ...data, requests: [queued, exhausted] }} busy={false} {...handlers} onRetry={onRetry} />);
  fireEvent.click(screen.getByRole("tab", { name: "발행 요청" }));
  expect(screen.getByText("자동 발행 요청 전달에 실패했습니다.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "같은 요청 재시도" }));
  expect(onRetry).toHaveBeenCalledExactlyOnceWith(exhausted.id);
});

it("filters request and history by exact route/date pairs and keeps legacy results identifiable", () => {
  const legacy = { ...history, id: "legacy", reason: "이전 버전 이력", routeDates: undefined };
  render(<ShuttleScheduleRecords data={{ ...data, requests: [queued], history: [history, legacy] }} busy={false} {...handlers} />);
  fireEvent.click(screen.getByRole("tab", { name: "발행 이력" }));
  fireEvent.change(screen.getByLabelText("노선 필터"), { target: { value: routes[0] } });
  fireEvent.change(screen.getByLabelText("날짜 필터 (KST)"), { target: { value: dates[1] } });
  expect(screen.queryByText(history.reason)).not.toBeInTheDocument();
  expect(screen.getByText(legacy.reason)).toBeInTheDocument();
  expect(screen.getByText("이전 기록에는 노선별 날짜 정보가 없습니다.")).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("날짜 필터 (KST)"), { target: { value: dates[0] } });
  expect(screen.getByText(history.reason)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("발행 상태 필터"), { target: { value: "delayed" } });
  expect(screen.queryByText(history.reason)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("발행 상태 필터"), { target: { value: "published" } });
  expect(screen.getByText(history.reason)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("tab", { name: "발행 요청" }));
  expect(screen.getByText(queued.reason)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("발행 상태 필터"), { target: { value: "published" } });
  expect(screen.queryByText(queued.reason)).not.toBeInTheDocument();
});

it("uses the applicable regular weekday range for a published record filter", () => {
  const regular: ShuttleAdminHistory = {
    ...history, reason: "금요일 편성 변경", dates: ["2026-12-14"], routeIds: ["shuttle-2"], routeDates: undefined,
    regularScopes: [{ routeId: "shuttle-2", origin: "campus", season: "vacation", dayGroup: "friday", startDate: "2026-12-14", endDate: "2026-12-28" }],
  };
  render(<ShuttleScheduleRecords data={{ ...data, history: [regular] }} busy={false} {...handlers} />);
  fireEvent.click(screen.getByRole("tab", { name: "발행 이력" }));
  fireEvent.change(screen.getByLabelText("노선 필터"), { target: { value: "shuttle-2" } });
  const date = screen.getByLabelText("날짜 필터 (KST)");
  fireEvent.change(date, { target: { value: "2026-12-14" } });
  expect(screen.queryByText(regular.reason)).not.toBeInTheDocument();
  fireEvent.change(date, { target: { value: "2026-12-18" } });
  expect(screen.getByText(regular.reason)).toBeInTheDocument();
  expect(screen.getByText("별내역 2026-12-14 ~ 2026-12-28")).toBeInTheDocument();
  fireEvent.change(date, { target: { value: "2026-12-22" } });
  expect(screen.queryByText(regular.reason)).not.toBeInTheDocument();
});

it("uses the page weekday rule for live request results on their start dates", async () => {
  const regular: ShuttleAdminRequestSummary = {
    ...queued, id: "weekday", reason: "월요일부터 운행", dates: ["2026-12-11"], routeIds: ["shuttle-1"], routeDates: [],
    regularScopes: [{ routeId: "shuttle-1", origin: "campus", season: "semester", dayGroup: "mondayToThursday", startDate: "2026-12-11", endDate: "2026-12-14" }],
  };
  const loader = vi.fn(async (query: ShuttleAdminRecordQuery): Promise<ShuttleAdminRecordPage> => query.section === "requests"
    ? { section: "requests", items: query.date === "2026-12-14" ? [regular] : [], nextCursor: null }
    : { section: "drafts", items: [], nextCursor: null });
  render(<ShuttleScheduleRecords data={{ ...data, requests: [regular] }} busy={false} {...handlers} loadRecords={loader} />);
  fireEvent.click(screen.getByRole("tab", { name: "발행 요청" }));
  const date = screen.getByLabelText("날짜 필터 (KST)");
  fireEvent.change(date, { target: { value: "2026-12-11" } });
  expect(await screen.findByText("조건에 맞는 발행 요청이 없습니다.")).toBeVisible();
  expect(screen.queryByText(regular.reason)).not.toBeInTheDocument();

  fireEvent.change(date, { target: { value: "2026-12-14" } });
  expect(await screen.findByText(regular.reason)).toBeVisible();
  expect(screen.getAllByText(regular.reason)).toHaveLength(1);
});

it("ends a regular timetable after the last matching weekday", () => {
  const regular: ShuttleAdminDraft = {
    id: "finished-week", kind: "regular", name: "목요일에 끝난 편성", profiles: [{
      id: "mon-thu", routeId: "shuttle-1", origin: "campus", season: "semester", dayGroup: "mondayToThursday",
      startDate: "2026-12-07", endDate: "2026-12-13", times: ["18:15"],
    }],
  };
  const upcoming: ShuttleAdminDraft = {
    ...regular, id: "next-week", name: "다음 주 편성", profiles: [{
      ...regular.profiles[0], id: "next-mon-thu", startDate: "2026-12-13", endDate: "2026-12-14",
    }],
  };
  const nowIso = "2026-12-11T00:00:00+09:00";
  render(<ShuttleScheduleRecords data={{
    ...data, activeDrafts: [regular, upcoming], cataloguePolicy: {
      nowIso, calendar: { specialPeriods: [], semesterPeriods: [], vacationPeriods: [] },
      holidays: { schemaVersion: 1, sourceUrl: PUBLIC_HOLIDAY_SOURCE_URL, lastSuccessAt: nowIso, years: [2026], holidays: [] },
    },
  }} busy={false} {...handlers} />);
  expect(screen.getByRole("button", { name: /다음 주 편성.*게시됨 · 예정/ })).toBeVisible();
  const ended = screen.getByText("목요일에 끝난 편성").closest("details");
  expect(ended).toHaveTextContent("종료 시간표");
  expect(ended).not.toHaveAttribute("open");
  fireEvent.change(screen.getByLabelText("시간표 상태 필터"), { target: { value: "ended" } });
  expect(screen.getByRole("button", { name: /목요일에 끝난 편성.*게시됨 · 종료/ })).toBeVisible();
});

it("marks the published source rather than the draft with the same ID and preserves the review trigger", () => {
  const draft: ShuttleAdminDraft = {
    id: "same-id", kind: "special", name: "편집 중 셔틀", sourceUrl: "https://example.test/",
    rows: [{ id: "special", routeId: "shuttle-0", mode: "add", dates: [dates[0]], times: ["18:40"] }],
  };
  const published = { ...draft, name: "공개 시간표" };
  const stored = { id: draft.id, draft, revision: 3, updatedAt: createdAt };
  const onSelect = vi.fn(), onReview = vi.fn();
  const nowIso = `${dates[0]}T09:00:00+09:00`;
  render(<ShuttleScheduleRecords data={{
    ...data, drafts: [stored], activeDrafts: [published], cataloguePolicy: {
      nowIso, calendar: { specialPeriods: [], semesterPeriods: [], vacationPeriods: [] },
      holidays: { schemaVersion: 1, sourceUrl: PUBLIC_HOLIDAY_SOURCE_URL, lastSuccessAt: nowIso, years: [2026], holidays: [] },
    },
  }}
    busy={false} selection={{ id: draft.id, source: "published" }} {...handlers} onSelect={onSelect} onReview={onReview} />);
  expect(screen.getByRole("button", { name: /편집 중 셔틀/ })).toHaveAttribute("aria-pressed", "false");
  const publicRow = screen.getByRole("button", { name: /공개 시간표/ });
  expect(publicRow).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(publicRow);
  expect(onSelect).toHaveBeenCalledWith(published, "published", stored, publicRow);
  const cancel = screen.getByRole("button", { name: "게시 취소 미리보기" });
  fireEvent.click(cancel);
  expect(onReview).toHaveBeenCalledWith({ kind: "cancel", id: draft.id }, cancel);
});

it("explains why failed requests cannot be retried when publishing is disabled", () => {
  const onRetry = vi.fn();
  render(<ShuttleScheduleRecords data={{ ...data, publishingEnabled: false, requests: [{ ...queued, state: "failed" }] }}
    busy={false} {...handlers} onRetry={onRetry} />);
  fireEvent.click(screen.getByRole("tab", { name: "발행 요청" }));
  const retry = screen.getByRole("button", { name: "같은 요청 재시도" });
  expect(retry).toBeDisabled();
  expect(retry).toHaveAccessibleDescription("이 환경에서는 발행이 비활성화되어 재시도할 수 없습니다.");
  fireEvent.click(retry);
  expect(onRetry).not.toHaveBeenCalled();
});

it("uses the filtered route and KST date for holiday status and reveals read-only past records", () => {
  const timetable: ShuttleAdminDraft = {
    id: "notice", kind: "special", name: "노선별 특별운행", sourceUrl: "https://example.test/",
    rows: [
      { id: "suspend", routeId: "shuttle-0", mode: "suspend", dates: ["2026-12-08"], times: [] },
      { id: "add", routeId: "shuttle-2", mode: "add", dates: ["2026-12-09", "2026-12-10"], times: ["18:40"] },
    ],
  };
  const nowIso = "2026-12-08T09:00:00+09:00";
  const calendar = { specialPeriods: [], semesterPeriods: [], vacationPeriods: [] };
  render(<ShuttleScheduleRecords data={{
    ...data, activeDrafts: [timetable], activeStatuses: { notice: "closed" }, cataloguePolicy: {
      calendar, nowIso,
      holidays: { schemaVersion: 1, sourceUrl: PUBLIC_HOLIDAY_SOURCE_URL, lastSuccessAt: nowIso, years: [2026], holidays: [{ date: "2026-12-10", names: ["휴무"] }] },
    }, archivedSpecials: [{
      id: "archive-1", noticeId: "notice", name: "종료된 이전 일정", startDate: "2026-12-07", endDate: "2026-12-07",
      sourceUrl: "https://example.test/archive",
      description: "보관 안내", routes: ["shuttle-2"], applicableDates: ["2026-12-07"], addedTimes: ["19:00"],
    }],
  }} busy={false} {...handlers} />);
  const ended = screen.getByText("종료 시간표", { exact: false }).closest("details");
  expect(ended).not.toHaveAttribute("open");
  expect(screen.getByText("게시됨 · 운휴")).toBeVisible();
  fireEvent.change(screen.getByLabelText("노선 필터"), { target: { value: "shuttle-2" } });
  fireEvent.change(screen.getByLabelText("날짜 필터 (KST)"), { target: { value: "2026-12-09" } });
  expect(screen.getByText("게시됨 · 예정")).toBeVisible();
  expect(screen.queryByText("게시됨 · 운휴")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("날짜 필터 (KST)"), { target: { value: "2026-12-10" } });
  expect(screen.getByText("게시됨 · 운휴")).toBeVisible();
  fireEvent.change(screen.getByLabelText("날짜 필터 (KST)"), { target: { value: "2026-12-07" } });
  expect(screen.getByText("종료 시간표", { exact: false }).closest("details")).toHaveAttribute("open");
  expect(screen.getByText("종료된 이전 일정")).toBeVisible();
  const archive = screen.getByText("종료된 이전 일정").closest("summary")!;
  expect(archive.closest("details")).not.toHaveAttribute("open");
  fireEvent.click(archive);
  const source = screen.getByRole("link", { name: "공지 원문 보기" });
  expect(source).toHaveClass("inline-flex", "min-h-12", "items-center", "underline");
  expect(source).toHaveAttribute("href", "https://example.test/archive");
  expect(source).toHaveAttribute("target", "_blank");
  expect(source).toHaveAttribute("rel", "noopener noreferrer");
  expect(screen.queryByRole("button", { name: "게시 취소 미리보기" })).not.toBeInTheDocument();
});

it("groups baseline regular rows by route and copies only axes with departure times", () => {
  const first = { id: "base-one", routeId: "shuttle-1", origin: "campus", season: "semester", dayGroup: "friday", times: ["15:30"] } as const;
  const viewData: ShuttleAdminResponse = {
    ...data, legacyRegular: [{ ...first, times: [...first.times] }, { ...first, id: "base-empty", season: "vacation", times: [] }],
    managedRegularRouteIds: ["shuttle-1"],
  };
  const onCopyLegacy = vi.fn();
  render(<ShuttleScheduleRecords data={viewData} busy={false} {...handlers} onCopyLegacy={onCopyLegacy} />);
  fireEvent.click(screen.getByText("정규 기준표", { exact: false }));
  fireEvent.click(screen.getByText("석계역", { exact: false, selector: "summary" }));
  const buttons = screen.getAllByRole("button", { name: "편성 초안으로 복사" });
  expect(buttons[1]).toBeDisabled();
  expect(screen.getByText("편성 자료 없음")).toBeVisible();
  expect(screen.getByText("관리자 소유", { exact: false })).toBeVisible();
  fireEvent.click(buttons[0]);
  expect(onCopyLegacy).toHaveBeenCalledWith(first, buttons[0]);
  expect(buttons[0]).toHaveAttribute("data-shuttle-record-id", first.id);
});

it("keeps archived all-route intervals discoverable under a route filter", () => {
  render(<ShuttleScheduleRecords data={{ ...data, archivedSpecials: [{
    id: "festival", name: "축제 간격 운행", description: "배차 간격 조정", startDate: "2026-10-06", endDate: "2026-10-06",
    routes: [], applicableDates: ["2026-10-06"],
    daytimeIntervals: { changeTime: "10:00", beforeMinutes: 10, afterMinutes: 30 },
  }] }} busy={false} {...handlers} />);
  fireEvent.change(screen.getByLabelText("노선 필터"), { target: { value: "shuttle-1" } });
  fireEvent.change(screen.getByLabelText("날짜 필터 (KST)"), { target: { value: "2026-10-06" } });
  expect(screen.getByText("축제 간격 운행")).toBeVisible();
  expect(screen.queryByRole("button", { name: /축제 간격 운행/ })).not.toBeInTheDocument();
});

it("moves tab focus with arrows and keeps the selection until activation", () => {
  render(<ShuttleScheduleRecords data={data} busy={false} {...handlers} />);
  expect(screen.getByRole("tablist", { name: "셔틀 관리 목록" })).toHaveClass("admin-view-switcher");
  const timetable = screen.getByRole("tab", { name: "시간표" });
  const requests = screen.getByRole("tab", { name: "발행 요청" });
  const audit = screen.getByRole("tab", { name: "발행 이력" });
  timetable.focus();
  fireEvent.keyDown(timetable, { key: "ArrowRight" });
  expect(requests).toHaveFocus();
  expect(timetable).toHaveAttribute("aria-selected", "true");
  fireEvent.keyDown(requests, { key: "End" });
  expect(audit).toHaveFocus();
  fireEvent.click(audit);
  expect(audit).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tabpanel", { name: "발행 이력" })).toBeVisible();
});

it("loads older history through an empty matching page and preserves it across live queue polls", async () => {
  const older = { ...history, id: "older", reason: "이전 100건 밖 이력" };
  const loader = vi.fn(async (query: ShuttleAdminRecordQuery): Promise<ShuttleAdminRecordPage> => {
    if (query.section === "history") return query.cursor
      ? { section: "history", items: [older], nextCursor: null }
      : { section: "history", items: [], nextCursor: "older-cursor" };
    if (query.section === "requests") return { section: "requests", items: [], nextCursor: null };
    return { section: "drafts", items: [], nextCursor: null };
  });
  const { rerender } = render(<ShuttleScheduleRecords data={data} busy={false} {...handlers} loadRecords={loader} />);
  fireEvent.click(screen.getByRole("tab", { name: "발행 이력" }));
  fireEvent.click(await screen.findByRole("button", { name: "더 보기" }));
  expect(await screen.findByText(older.reason)).toBeVisible();
  expect(loader.mock.calls.map(([query]) => query)).toContainEqual({ section: "history", cursor: "older-cursor" });
  const count = loader.mock.calls.length;
  rerender(<ShuttleScheduleRecords data={{ ...data, requests: [{ ...queued, state: "processing" }] }} busy={false} {...handlers} loadRecords={loader} />);
  expect(screen.getByText(older.reason)).toBeVisible();
  expect(loader).toHaveBeenCalledTimes(count);
});

it("continues from a disjoint new history head after the old archive reached its last page", async () => {
  const oldTail = { ...history, id: "old-tail", reason: "저장된 이전 끝", createdAt: "2026-11-27T00:00:00.000Z" };
  const oldHead = { ...history, id: "old-head", reason: "저장된 이전 첫 기록", createdAt: "2026-11-28T00:00:00.000Z" };
  const bridge = { ...history, id: "bridge", reason: "사이의 발행 기록", createdAt: "2026-11-29T00:00:00.000Z" };
  const newHead = { ...history, id: "new-head", reason: "새 첫 발행 기록", createdAt: "2026-11-30T00:00:00.000Z" };
  let refreshed = false;
  const loader = vi.fn(async (query: ShuttleAdminRecordQuery): Promise<ShuttleAdminRecordPage> => {
    if (query.section !== "history") return { section: "drafts", items: [], nextCursor: null };
    if (query.cursor === "old-tail") return { section: "history", items: [oldTail], nextCursor: null };
    if (query.cursor === "bridge") return { section: "history", items: [bridge, oldHead, oldTail], nextCursor: null };
    return refreshed ? { section: "history", items: [newHead], nextCursor: "bridge" }
      : { section: "history", items: [oldHead], nextCursor: "old-tail" };
  });
  const { rerender } = render(<ShuttleScheduleRecords data={data} busy={false} {...handlers} loadRecords={loader} historyRefresh="old" />);
  fireEvent.click(screen.getByRole("tab", { name: "발행 이력" }));
  fireEvent.click(await screen.findByRole("button", { name: "더 보기" }));
  expect(await screen.findByText(oldTail.reason)).toBeVisible();
  expect(screen.queryByRole("button", { name: "더 보기" })).not.toBeInTheDocument();

  refreshed = true;
  rerender(<ShuttleScheduleRecords data={data} busy={false} {...handlers} loadRecords={loader} historyRefresh="new" />);
  expect(await screen.findByText(newHead.reason)).toBeVisible();
  expect(screen.getByText(oldTail.reason)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
  const inserted = await screen.findByText(bridge.reason);
  expect(inserted.compareDocumentPosition(screen.getByText(oldHead.reason))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(screen.getAllByText(oldTail.reason)).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "더 보기" })).not.toBeInTheDocument();
});

it("aborts stale filter pages and keeps unpaged processing requests visible", async () => {
  let resolvePrevious: ((page: ShuttleAdminRecordPage) => void) | undefined;
  let previousSignal: AbortSignal | undefined;
  const loader = vi.fn(async (query: ShuttleAdminRecordQuery, signal: AbortSignal): Promise<ShuttleAdminRecordPage> => {
    if (query.section === "requests") {
      if (!query.routeId) {
        previousSignal = signal;
        return await new Promise(resolve => { resolvePrevious = resolve; });
      }
      return { section: "requests", items: [], nextCursor: null };
    }
    return { section: "drafts", items: [], nextCursor: null };
  });
  const live = { ...queued, id: "live", state: "processing" as const, reason: "다른 페이지의 진행 중 요청" };
  const { rerender } = render(<ShuttleScheduleRecords data={{ ...data, requests: [live] }} busy={false} {...handlers} loadRecords={loader} />);
  fireEvent.click(screen.getByRole("tab", { name: "발행 요청" }));
  await waitFor(() => expect(resolvePrevious).toBeDefined());
  fireEvent.change(screen.getByLabelText("노선 필터"), { target: { value: routes[0] } });
  await waitFor(() => expect(previousSignal?.aborted).toBe(true));
  await act(async () => resolvePrevious?.({ section: "requests", items: [{ ...queued, reason: "이전 필터 결과" }], nextCursor: null }));
  expect(screen.queryByText("이전 필터 결과")).not.toBeInTheDocument();
  expect(screen.getByText(live.reason)).toBeVisible();
  rerender(<ShuttleScheduleRecords data={{ ...data, requests: [{ ...live, state: "published" }] }} busy={false} {...handlers} loadRecords={loader} />);
  expect(screen.getByRole("list", { name: "완료된 요청 목록" })).toHaveTextContent(live.reason);
});
