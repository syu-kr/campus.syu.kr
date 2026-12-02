import type { ReactNode } from "react";
import { Button } from "@/app/components/Button";
import { Modal } from "@/app/components/Modal";
import type { ShuttleAdminIssue, ShuttleAdminPreview, ShuttleAdminRequestKind } from "@/types/shuttle-admin";
import { shuttleOriginName, shuttleRouteName } from "./ShuttleScheduleDraftForm";
import { shortScheduleVersion, shuttleRequestKindNames } from "./ShuttleScheduleRecords";

function isHttpsSource(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  }
  catch { return false; }
}

function departuresLabel(times: string[]) {
  return times.length ? times.join(" · ") : "출발편 없음";
}

export function ShuttleScheduleReview({ preview, kind, sourceUrl, targetVersion, includeRegular, blocked, reason, busy, error, awaitingReceipt, receiptRecovery, returnFocusTo, onChangeReason, onClose, onConfirm, onIssue }: {
  preview: ShuttleAdminPreview;
  kind: ShuttleAdminRequestKind;
  sourceUrl?: string;
  targetVersion?: string;
  includeRegular?: boolean;
  blocked?: string;
  reason: string;
  busy: boolean;
  error: string;
  awaitingReceipt: boolean;
  receiptRecovery: ReactNode;
  returnFocusTo: HTMLElement | null;
  onChangeReason: (reason: string) => void;
  onClose: () => void;
  onConfirm: () => void;
  onIssue?: (issue: ShuttleAdminIssue) => void;
}) {
  const label = shuttleRequestKindNames[kind];
  const unavailable = blocked ?? (preview.issues.length > 0 ? "아래 오류를 해결한 뒤 다시 검토하세요." : undefined);

  return <Modal isOpen title={`${label} 미리보기`} onClose={onClose} returnFocusTo={returnFocusTo} size="lg">
    <form onSubmit={event => { event.preventDefault(); if (!busy && !unavailable && reason.trim()) onConfirm(); }} className="admin-shuttle-review" aria-busy={busy}>
      <p className="text-sm">기준 시간표 <code title={preview.scheduleVersion}>{shortScheduleVersion(preview.scheduleVersion)}</code></p>
      {targetVersion && <p className="text-sm">복원 대상 <code title={targetVersion}>{shortScheduleVersion(targetVersion)}</code></p>}
      {kind === "restore" && <p>{includeRegular ? "복원 범위에 특별운행과 정규 편성을 포함합니다." : "특별운행을 복원합니다."}</p>}
      {Boolean(preview.firstRegularOwnershipRoutes?.length) && <div className="admin-content-preview-surface">
        <h3>노선 관리 범위</h3>
        <p>{preview.firstRegularOwnershipRoutes?.map(shuttleRouteName).join(" · ")}의 첫 정규 발행부터 해당 노선의 전체 출발지와 요일에 관리자 시간표가 우선합니다. 시간표를 복원한 뒤에도 노선 관리권은 유지됩니다.</p>
      </div>}
      {sourceUrl && isHttpsSource(sourceUrl) && <a className="admin-content-preview-link underline" href={sourceUrl} target="_blank" rel="noopener noreferrer">공지 원문 보기</a>}
      {preview.historicalDates && preview.historicalDates.length > 0 && <div className="admin-content-preview-surface">
        <h3>종료된 적용일 이력</h3>
        <p>{preview.historicalDates.join(" · ")}</p>
      </div>}
      {preview.issues.length > 0 && <div className="admin-content-error" role="alert">
        <p>{unavailable}</p>
        <ul className="ml-5 list-disc">{preview.issues.map((issue, index) => <li key={`${issue.code}-${issue.rowId}-${issue.date}-${index}`}>
          {issue.date ? `${issue.date} · ` : ""}{issue.message}
          {onIssue && <Button variant="ghost" onClick={() => onIssue(issue)}>입력으로 이동</Button>}
        </li>)}</ul>
      </div>}
      {preview.changes.length ? <ul className="admin-shuttle-comparisons">{preview.changes.map((change, index) => {
        const added = change.after.filter(time => !change.before.includes(time));
        const removed = change.before.filter(time => !change.after.includes(time));
        const needsConfirmation = change.unconfirmed || preview.issues.some(issue => issue.date === change.date && issue.code === "DAY_INELIGIBLE");
        return <li className="admin-shuttle-row" key={`${change.routeId}-${change.origin}-${change.date}-${index}`}>
          <h3>{change.date} · {shuttleRouteName(change.routeId)} · {shuttleOriginName(change.origin)}</h3>
          {(added.length > 0 || removed.length > 0) && <div className="admin-shuttle-changes">
            {added.length > 0 && <p><strong>추가</strong>{" "}{added.join(" · ")}</p>}
            {removed.length > 0 && <p><strong>제거</strong>{" "}{removed.join(" · ")}</p>}
          </div>}
          <dl className="admin-shuttle-fields admin-shuttle-departures">
            <div>
              <dt>기존 출발편</dt><dd>{departuresLabel(change.before)}</dd>
              {change.before.length > 0 && <dd className="admin-shuttle-meta">기존 첫차 {change.before[0]} · 막차 {change.before.at(-1)}</dd>}
            </div>
            <div>
              <dt>변경 후 출발편</dt><dd>{departuresLabel(change.after)}</dd>
              {change.after.length > 0
                ? <dd className="admin-shuttle-meta">변경 후 첫차 {change.after[0]} · 막차 {change.after.at(-1)}</dd>
                : <dd>{needsConfirmation ? "공식 운행 상태 확인 필요" : change.closed ? "변경 후 운휴" : "편성 자료 없음"}</dd>}
            </div>
          </dl>
          {change.elapsed && change.elapsed.length > 0 && <p>이미 지난 출발편 {change.elapsed.join(" · ")}</p>}
        </li>;
      })}</ul> : <p>비교할 출발편 변경이 없습니다.</p>}
      {error && <p className="admin-content-error" role="alert">{error}</p>}
      {receiptRecovery}
      {!preview.issues.length && blocked && <p>{blocked}</p>}
      <label className="admin-content-field">
        <span>변경 사유</span>
        <textarea required disabled={busy || Boolean(unavailable) || awaitingReceipt} maxLength={500} rows={2} value={reason} onChange={event => onChangeReason(event.target.value)} />
      </label>
      <div className="admin-content-actions">
        <Button disabled={busy} variant="secondary" onClick={onClose}>검토 닫기</Button>
        <Button type="submit" disabled={busy || Boolean(unavailable) || !reason.trim()}>{busy ? "처리 중…" : awaitingReceipt ? "같은 요청으로 접수 확인" : `${label} 요청`}</Button>
      </div>
    </form>
  </Modal>;
}
