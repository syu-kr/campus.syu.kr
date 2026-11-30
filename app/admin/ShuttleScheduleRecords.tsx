import { useState } from "react";
import { Button } from "@/app/components/Button";
import type { ShuttleAdminDraft, ShuttleAdminRecordScope, ShuttleAdminRequestKind, ShuttleAdminRequestState, ShuttleAdminResponse, ShuttleAdminTarget, StoredShuttleDraft } from "@/types/shuttle-admin";
import { ShuttleFilterSelect, shuttleRouteName, shuttleRouteOptions } from "./ShuttleScheduleDraftForm";

export const shuttleRequestKindNames = { publish: "발행", cancel: "게시 취소", restore: "복원" } satisfies Record<ShuttleAdminRequestKind, string>;
export const shuttleRequestStatusNames = {
  queued: "발행 대기", processing: "발행 중", verifying: "공개 확인 중", published: "발행 완료",
  superseded: "활성화 완료 · 후속 발행으로 대체됨", conflict: "충돌", elapsed: "적용일 경과",
  failed: "활성 전환 전 실패", delayed: "공개 확인 지연",
  withdrawn: "발행 요청 철회",
} satisfies Record<ShuttleAdminRequestState, string>;

const operatingStatusNames = {
  scheduled: "예정", active: "적용 중", ended: "종료", unconfirmed: "운행 미확인", closed: "운휴", exception: "공식 예외 적용",
} as const;
const statusOptions = [
  { value: "all", label: "모든 상태" }, { value: "draft", label: "초안" }, { value: "published", label: "게시됨" },
  ...Object.entries(operatingStatusNames).map(([value, label]) => ({ value, label })),
];
const publicationStatusOptions = [
  { value: "all", label: "모든 발행 상태" },
  ...Object.entries(shuttleRequestStatusNames).map(([value, label]) => ({ value, label })),
];

export type ShuttleRecordSelection = { id: string; source: "draft" | "published" };

function formatKstTimestamp(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
}

export function shortScheduleVersion(version: string) {
  return version.length <= 16 ? version : version.slice(0, 12);
}

function formatDates(dates: string[]) {
  const result = [...new Set(dates)].sort();
  if (result.length === 0) return "";
  if (result.length > 4) return `${result[0]} ~ ${result.at(-1)} (${result.length}일)`;
  return result.join(", ");
}

function describeDraft(draft: ShuttleAdminDraft) {
  const rows = draft.kind === "special" ? draft.rows : draft.profiles;
  const dates = draft.kind === "special" ? formatDates(draft.rows.flatMap(row => row.dates)) : draft.profiles
    .map(profile => `${profile.startDate}~${profile.endDate}`).filter((value, index, all) => all.indexOf(value) === index).join(", ");
  return `${draft.kind === "special" ? "특별운행" : "정규 시간표"} · ${[...new Set(rows.map(row => shuttleRouteName(row.routeId)))].join(", ")}${dates ? ` · ${dates}` : ""}`;
}

function describeRecord(record: ShuttleAdminRecordScope) {
  const { routeDates } = record;
  if (!routeDates) return [record.routeIds.map(shuttleRouteName).join(", "), formatDates(record.dates)].filter(Boolean).join(" · ");
  return record.routeIds.map(routeId => {
    const dates = formatDates(routeDates.filter(pair => pair.routeId === routeId).map(pair => pair.date));
    const ranges = [...new Set(record.regularScopes?.filter(scope => scope.routeId === routeId)
      .map(scope => scope.startDate === scope.endDate ? scope.startDate : `${scope.startDate} ~ ${scope.endDate}`))].join(", ");
    return [shuttleRouteName(routeId), dates, ranges].filter(Boolean).join(" ");
  }).join(" · ");
}

export function ShuttleScheduleRecords({ data, selection, busy, onSelect, onReview, onRetry, onWithdraw }: {
  data: ShuttleAdminResponse;
  selection?: ShuttleRecordSelection;
  busy: boolean;
  onSelect: (draft: ShuttleAdminDraft, source: ShuttleRecordSelection["source"], stored?: StoredShuttleDraft) => void;
  onReview: (target: ShuttleAdminTarget, trigger: HTMLButtonElement) => void;
  onRetry: (requestId: string) => void;
  onWithdraw: (requestId: string) => void;
}) {
  const [date, setDate] = useState("");
  const [routeId, setRouteId] = useState("all");
  const [status, setStatus] = useState("all");
  const [publicationStatus, setPublicationStatus] = useState("all");
  const [includeRegular, setIncludeRegular] = useState(false);
  const matchesRoute = (id: string) => routeId === "all" || routeId === id;
  function matchesDraft(draft: ShuttleAdminDraft) {
    return draft.kind === "special" ? draft.rows.some(row => matchesRoute(row.routeId) && (!date || row.dates.includes(date)))
      : draft.profiles.some(profile => matchesRoute(profile.routeId) && (!date || profile.startDate <= date && date <= profile.endDate));
  }
  function activeStatus(draft: ShuttleAdminDraft) {
    return data.activeStatuses?.[draft.id] ?? "unconfirmed";
  }
  const showDrafts = status === "all" || status === "draft";
  const drafts = showDrafts ? data.drafts.filter(item => matchesDraft(item.draft)) : [];
  const published = data.activeDrafts.filter(draft => matchesDraft(draft) && (status === "all" || status === "published" || status === activeStatus(draft)));
  const weekday = date ? new Date(date + "T00:00:00Z").getUTCDay() : 0;
  function matchesRecord(record: ShuttleAdminRecordScope) {
    if (!date) return routeId === "all" || record.routeIds.includes(routeId);
    if (record.routeDates?.some(pair => pair.date === date && matchesRoute(pair.routeId))) return true;
    if (record.regularScopes?.some(scope => matchesRoute(scope.routeId) && scope.startDate <= date && date <= scope.endDate
      && (scope.startDate === date || (scope.dayGroup === "friday" ? weekday === 5 : weekday >= 1 && weekday <= 4)))) return true;
    return record.routeDates === undefined && record.dates.includes(date) && (routeId === "all" || record.routeIds.includes(routeId));
  }
  const matchesPublicationStatus = (state?: ShuttleAdminRequestState) => publicationStatus === "all" || publicationStatus === state;
  const requestStatus = new Map(data.requests.map(request => [request.id, request.state]));
  const requests = data.requests.filter(request => matchesRecord(request) && matchesPublicationStatus(request.state));
  const history = data.history.flatMap(item => {
    const state = item.verificationState ?? requestStatus.get(item.requestId);
    return matchesRecord(item) && matchesPublicationStatus(state) ? [{ item, state }] : [];
  });
  const requestsOpen = requests.some(request => request.state === "queued" || request.state === "failed")
    || publicationStatus !== "all" && requests.length > 0;
  const hasLegacyDates = (record: ShuttleAdminRecordScope) => Boolean(date && routeId !== "all" && record.routeDates === undefined
    && record.dates.length > 1 && record.routeIds.length > 1);
  const selected = (id: string, source: ShuttleRecordSelection["source"]) => selection?.id === id && selection.source === source;

  return <aside className="admin-shuttle-records" aria-label="셔틀 시간표 목록">
    <div className="admin-content-list">
      <div className="admin-shuttle-filters">
        <ShuttleFilterSelect label="노선 필터" value={routeId} onChange={setRouteId} options={[{ value: "all", label: "모든 노선" }, ...shuttleRouteOptions]} />
        <ShuttleFilterSelect label="시간표 상태 필터" value={status} onChange={setStatus} options={statusOptions} />
        <ShuttleFilterSelect label="발행 상태 필터" value={publicationStatus} onChange={setPublicationStatus} options={publicationStatusOptions} />
        <label><span>날짜 필터 (KST)</span><input type="date" value={date} onChange={event => setDate(event.target.value)} /></label>
      </div>
      {showDrafts && <h3 className="font-semibold">초안</h3>}
      {drafts.length ? <ul>
        {drafts.map(item => <li key={item.id}>
          <button type="button" disabled={busy} aria-pressed={selected(item.id, "draft")} onClick={() => onSelect(item.draft, "draft", item)}>
            <strong>{item.draft.name || "제목 없는 초안"}</strong><span>{describeDraft(item.draft)}</span><time dateTime={item.updatedAt}>{formatKstTimestamp(item.updatedAt)}</time>
          </button>
        </li>)}
      </ul> : showDrafts ? <p>조건에 맞는 초안이 없습니다.</p> : null}
      {status !== "draft" && <h3 className="mt-4 font-semibold">게시 시간표</h3>}
      {published.length ? <ul>
        {published.map(item => <li key={item.id}>
          <button type="button" disabled={busy} aria-pressed={selected(item.id, "published")} onClick={() => onSelect(item, "published", data.drafts.find(draft => draft.id === item.id))}>
            <strong>{item.name}</strong><span>게시됨 · {operatingStatusNames[activeStatus(item)]}</span><span>{describeDraft(item)}</span>
          </button>
          {item.kind === "special" && activeStatus(item) !== "ended" && <Button variant="ghost" disabled={busy} onClick={event => onReview({ kind: "cancel", id: item.id }, event.currentTarget)}>게시 취소 미리보기</Button>}
        </li>)}
      </ul> : status !== "draft" ? <p>조건에 맞는 게시 시간표가 없습니다.</p> : null}
    </div>
    <details className="admin-content-list" open={requestsOpen}>
      <summary className="cursor-pointer font-semibold">발행 요청 <span className="admin-shuttle-meta">{requests.length}건</span></summary>
      {requests.length ? <ol className="admin-shuttle-record-entries">
        {requests.map(request => <li key={request.id} className="break-words">
          <strong>{shuttleRequestKindNames[request.kind]} · {shuttleRequestStatusNames[request.state]}</strong>
          <p>{request.reason}</p>
          <p className="text-sm">{describeRecord(request)}</p>
          {hasLegacyDates(request) && <p className="admin-shuttle-meta">이전 기록에는 노선별 날짜 정보가 없습니다.</p>}
          <time dateTime={request.createdAt} className="block text-sm">{formatKstTimestamp(request.createdAt)}</time>
          <small>요청 {request.id}</small>
          {request.error && <p className="text-sm" role="status">{request.error}</p>}
          {request.state === "failed" && <>
            <Button variant="secondary" disabled={busy || !data.publishingEnabled} aria-describedby={data.publishingEnabled ? undefined : `shuttle-retry-disabled-${request.id}`} onClick={() => onRetry(request.id)}>같은 요청 재시도</Button>
            {!data.publishingEnabled && <p id={`shuttle-retry-disabled-${request.id}`} className="admin-shuttle-meta">이 환경에서는 발행이 비활성화되어 재시도할 수 없습니다.</p>}
          </>}
          {request.state === "queued" && <Button variant="ghost" disabled={busy} onClick={() => onWithdraw(request.id)}>발행 요청 철회</Button>}
        </li>)}
      </ol> : <p className="mt-3">조건에 맞는 발행 요청이 없습니다.</p>}
    </details>
    <details className="admin-content-list">
      <summary className="cursor-pointer font-semibold">발행 이력과 복원 <span className="admin-shuttle-meta">{history.length}건</span></summary>
      {history.length ? <>
        <label className="admin-shuttle-restore-scope"><input type="checkbox" checked={includeRegular} onChange={event => setIncludeRegular(event.target.checked)} /><span>복원에 정규 편성 포함</span></label>
        <ol className="admin-shuttle-record-entries">{history.map(({ item, state }) => <li key={item.id} className="break-words">
          <strong>{shuttleRequestKindNames[item.kind]} · <time dateTime={item.createdAt}>{formatKstTimestamp(item.createdAt)}</time></strong>
          <p>{item.reason}</p>
          <p className="text-sm">관리자 {item.actorUid}</p>
          <p className="text-sm">{state ? shuttleRequestStatusNames[state] : "활성 전환 기록"}</p>
          <p className="text-sm">{describeRecord(item)}</p>
          {hasLegacyDates(item) && <p className="admin-shuttle-meta">이전 기록에는 노선별 날짜 정보가 없습니다.</p>}
          <p className="text-sm" title={`${item.previousScheduleVersion} → ${item.scheduleVersion}`}>버전 {shortScheduleVersion(item.previousScheduleVersion)} → {shortScheduleVersion(item.scheduleVersion)}</p>
          <Button variant="secondary" disabled={busy} onClick={event => onReview({ kind: "restore", historyId: item.id, includeRegular }, event.currentTarget)}>이전 시간표 복원 미리보기</Button>
        </li>)}</ol>
      </> : <p className="mt-3">조건에 맞는 발행 이력이 없습니다.</p>}
    </details>
  </aside>;
}
