import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ShuttleAdminDraft, ShuttleAdminHistory, ShuttleAdminRequestSummary, ShuttleAdminResponse } from "@/types/shuttle-admin";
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

it("filters request and history by exact route/date pairs and keeps legacy results identifiable", () => {
  const legacy = { ...history, id: "legacy", reason: "이전 버전 이력", routeDates: undefined };
  render(<ShuttleScheduleRecords data={{ ...data, requests: [queued], history: [history, legacy] }} busy={false} {...handlers} />);
  const route = screen.getByLabelText("노선 필터");
  const date = screen.getByLabelText("날짜 필터 (KST)");
  fireEvent.change(route, { target: { value: routes[0] } });
  fireEvent.change(date, { target: { value: dates[1] } });
  expect(screen.queryByText(queued.reason)).not.toBeInTheDocument();
  expect(screen.queryByText(history.reason)).not.toBeInTheDocument();
  expect(screen.getByText(legacy.reason)).toBeInTheDocument();
  expect(screen.getByText("이전 기록에는 노선별 날짜 정보가 없습니다.")).toBeInTheDocument();

  fireEvent.change(date, { target: { value: dates[0] } });
  expect(screen.getByText(queued.reason)).toBeInTheDocument();
  expect(screen.getByText(history.reason)).toBeInTheDocument();
  const state = screen.getByLabelText("발행 상태 필터");
  fireEvent.change(state, { target: { value: "queued" } });
  expect(screen.getByText(queued.reason)).toBeInTheDocument();
  expect(screen.queryByText(history.reason)).not.toBeInTheDocument();
  fireEvent.change(state, { target: { value: "published" } });
  expect(screen.queryByText(queued.reason)).not.toBeInTheDocument();
  expect(screen.getByText(history.reason)).toBeInTheDocument();
});

it("uses the applicable regular weekday range for a published record filter", () => {
  const regular: ShuttleAdminHistory = {
    ...history, reason: "금요일 편성 변경", dates: ["2026-12-14"], routeIds: ["shuttle-2"], routeDates: [],
    regularScopes: [{ routeId: "shuttle-2", origin: "campus", season: "vacation", dayGroup: "friday", startDate: "2026-12-14", endDate: "2026-12-28" }],
  };
  render(<ShuttleScheduleRecords data={{ ...data, history: [regular] }} busy={false} {...handlers} />);
  fireEvent.change(screen.getByLabelText("노선 필터"), { target: { value: "shuttle-2" } });
  const date = screen.getByLabelText("날짜 필터 (KST)");
  fireEvent.change(date, { target: { value: "2026-12-18" } });
  expect(screen.getByText(regular.reason)).toBeInTheDocument();
  fireEvent.change(date, { target: { value: "2026-12-22" } });
  expect(screen.queryByText(regular.reason)).not.toBeInTheDocument();
});

it("marks the published source rather than the draft with the same ID and preserves the review trigger", () => {
  const draft: ShuttleAdminDraft = {
    id: "same-id", kind: "special", name: "편집 중 셔틀", sourceUrl: "https://example.test/",
    rows: [{ id: "special", routeId: "shuttle-0", mode: "add", dates: [dates[0]], times: ["18:40"] }],
  };
  const published = { ...draft, name: "공개 시간표" };
  const stored = { id: draft.id, draft, revision: 3, updatedAt: createdAt };
  const onSelect = vi.fn(), onReview = vi.fn();
  render(<ShuttleScheduleRecords data={{ ...data, drafts: [stored], activeDrafts: [published] }}
    busy={false} selection={{ id: draft.id, source: "published" }} {...handlers} onSelect={onSelect} onReview={onReview} />);
  expect(screen.getByRole("button", { name: /편집 중 셔틀/ })).toHaveAttribute("aria-pressed", "false");
  const publicRow = screen.getByRole("button", { name: /공개 시간표/ });
  expect(publicRow).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(publicRow);
  expect(onSelect).toHaveBeenCalledWith(published, "published", stored);
  const cancel = screen.getByRole("button", { name: "게시 취소 미리보기" });
  fireEvent.click(cancel);
  expect(onReview).toHaveBeenCalledWith({ kind: "cancel", id: draft.id }, cancel);
});

it("explains why failed requests cannot be retried when publishing is disabled", () => {
  const onRetry = vi.fn();
  render(<ShuttleScheduleRecords data={{ ...data, publishingEnabled: false, requests: [{ ...queued, state: "failed" }] }}
    busy={false} {...handlers} onRetry={onRetry} />);
  const retry = screen.getByRole("button", { name: "같은 요청 재시도" });
  expect(retry).toBeDisabled();
  expect(retry).toHaveAccessibleDescription("이 환경에서는 발행이 비활성화되어 재시도할 수 없습니다.");
  fireEvent.click(retry);
  expect(onRetry).not.toHaveBeenCalled();
});
