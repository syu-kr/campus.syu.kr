import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { Button } from "@/app/components/Button";
import { Modal } from "@/app/components/Modal";
import type { ShuttleAdminIssue, ShuttleAdminPreview, ShuttleAdminRequestSummary, ShuttleAdminResponse, ShuttleAdminTarget, StoredShuttleDraft } from "@/types/shuttle-admin";
import { getAdminErrorMessage, readAdminApiResponse } from "./AdminSubmissionDetail";
import { ShuttleDraftConflict } from "./ShuttleDraftConflict";
import { newShuttleDraft, shuttleDraftFromInput, shuttleDraftInput, shuttleIssueFocusId, ShuttleScheduleDraftForm, type ShuttleDraftInput } from "./ShuttleScheduleDraftForm";
import { ShuttleScheduleRecords, shortScheduleVersion, shuttleRequestStatusNames, type ShuttleRecordSelection } from "./ShuttleScheduleRecords";
import { ShuttleScheduleReview } from "./ShuttleScheduleReview";
import "@/app/styles/m3/admin-shuttle.css";

type Edit = { input: ShuttleDraftInput; revision: number; saved: string; opened?: string; selection?: ShuttleRecordSelection };
type ReviewTarget = ShuttleAdminTarget | { kind: "publish"; id: string; expectedRevision: number };
type Review = { target: ReviewTarget; preview: ShuttleAdminPreview; trigger: HTMLButtonElement | null; sourceUrl?: string; targetVersion?: string };
type PendingReceipt = { key: string; fingerprint: string };

const endpoint = "/api/admin/shuttle-schedules";
const requestFailed = "셔틀 시간표 요청을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.";
const receiptUnclear = "발행 요청 접수 여부를 확인하지 못했습니다. 같은 요청으로 다시 확인해 주세요.";
const refreshableStates = new Set(["queued", "processing", "verifying", "delayed"]);

class ShuttleRequestError extends Error {
  constructor(message: string, readonly status: number, readonly issues: ShuttleAdminIssue[] = [], readonly code?: string) { super(message); }
}

type ErrorDetails = { code?: unknown; error?: unknown; field?: unknown; rowId?: unknown; issues?: unknown };

function responseIssues(value: ErrorDetails | null): ShuttleAdminIssue[] {
  if (Array.isArray(value?.issues)) return value.issues.filter((issue): issue is ShuttleAdminIssue =>
    issue && typeof issue.code === "string" && typeof issue.message === "string");
  if (typeof value?.field !== "string" || typeof value.error !== "string") return [];
  return [{ code: typeof value.code === "string" ? value.code : "INVALID_INPUT", message: value.error, field: value.field, rowId: typeof value.rowId === "string" ? value.rowId : undefined }];
}

function getPendingReceipt(storageKey: string): PendingReceipt | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    if (value && typeof value === "object" && "key" in value && "fingerprint" in value && typeof value.key === "string" && typeof value.fingerprint === "string") return { key: value.key, fingerprint: value.fingerprint };
  } catch { /* The in-memory key is kept if storage is unavailable. */ }
  return null;
}

async function payloadFingerprint(body: object) {
  const bytes = new TextEncoder().encode(JSON.stringify(body));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

function useShuttleApi(user: User, onAccessLost: () => void) {
  const inFlight = useRef(new Set<AbortController>());
  const denied = useRef(false);

  useEffect(() => {
    const controllers = inFlight.current;
    return () => { for (const controller of controllers) controller.abort(); };
  }, [user]);

  return useCallback(async <T,>(body?: object, query?: URLSearchParams, reader?: AbortSignal): Promise<T> => {
    const controller = new AbortController();
    const abortRead = () => controller.abort();
    reader?.addEventListener("abort", abortRead, { once: true });
    if (reader?.aborted) controller.abort();
    inFlight.current.add(controller);
    const abort = new Promise<never>((_, reject) => {
      controller.signal.addEventListener("abort", () => reject(new Error(requestFailed)), { once: true });
    });
    const timeout = setTimeout(() => controller.abort(), 20_000);
    try {
      controller.signal.throwIfAborted();
      const response = await Promise.race([(async () => {
        const token = await user.getIdToken();
        controller.signal.throwIfAborted();
        return fetch(query ? `${endpoint}?${query}` : endpoint, {
          method: body ? "POST" : "GET", cache: "no-store", signal: controller.signal,
          headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });
      })(), abort]);
      controller.signal.throwIfAborted();
      if ((response.status === 401 || response.status === 403) && !denied.current) {
        denied.current = true;
        onAccessLost();
      }
      const details: Promise<ErrorDetails | null> | null = response.status === 400 || response.status === 409 ? response.clone().json().catch(() => null) : null;
      try { return await Promise.race([readAdminApiResponse<T>(response), abort]); }
      catch (cause) {
        const errorDetails = details ? await Promise.race([details, abort]) : null;
        throw new ShuttleRequestError(getAdminErrorMessage(cause, requestFailed), response.ok ? 0 : response.status, responseIssues(errorDetails), typeof errorDetails?.code === "string" ? errorDetails.code : undefined);
      }
    } finally {
      clearTimeout(timeout);
      reader?.removeEventListener("abort", abortRead);
      inFlight.current.delete(controller);
    }
  }, [user, onAccessLost]);
}

export function ShuttleScheduleManager({ user, active, onAccessLost }: { user: User; active: boolean; onAccessLost: () => void }) {
  const [data, setData] = useState<ShuttleAdminResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [draftNotice, setDraftNotice] = useState("");
  const [edit, setEdit] = useState<Edit | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [issues, setIssues] = useState<ShuttleAdminIssue[]>([]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [conflictReview, setConflictReview] = useState<{ latest: StoredShuttleDraft | null; trigger: HTMLButtonElement } | null>(null);
  const [discard, setDiscard] = useState<(() => void) | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [withdrawId, setWithdrawId] = useState("");
  const [awaitingReceipt, setAwaitingReceipt] = useState(false);
  const [hasPendingReceipt, setHasPendingReceipt] = useState(false);
  const actionBusy = useRef(false);
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const loadingRequest = useRef<AbortController | null>(null);
  const storageKey = `shuttle-admin-receipt:${user.uid}`;
  const pendingReceipt = useRef<PendingReceipt | null>(null);
  const request = useShuttleApi(user, onAccessLost);
  const serializedInput = edit && JSON.stringify(edit.input);
  const dirty = edit !== null && serializedInput !== edit.saved;
  const changedSinceOpening = edit !== null && serializedInput !== (edit.opened ?? edit.saved);

  const savePendingReceipt = useCallback((receipt: PendingReceipt | null) => {
    pendingReceipt.current = receipt;
    setHasPendingReceipt(Boolean(receipt));
    try {
      if (receipt) sessionStorage.setItem(storageKey, JSON.stringify(receipt));
      else sessionStorage.removeItem(storageKey);
    } catch { /* Retain the key in this page when storage is unavailable. */ }
  }, [storageKey]);

  const recoverReceipt = useCallback(async (signal?: AbortSignal) => {
    const pending = pendingReceipt.current ?? getPendingReceipt(storageKey);
    if (!pending) return false;
    setHasPendingReceipt(true);
    const result = await request<{ request: ShuttleAdminRequestSummary | null }>(undefined, new URLSearchParams({ idempotencyKey: pending.key }), signal);
    if (signal?.aborted || !result.request || (pendingReceipt.current ?? getPendingReceipt(storageKey))?.key !== pending.key) return false;
    savePendingReceipt(null);
    setAwaitingReceipt(false);
    setNotice(`요청 ${result.request.id} · ${shuttleRequestStatusNames[result.request.state]}`);
    return true;
  }, [request, savePendingReceipt, storageKey]);

  const reload = useCallback(async (showLoading: boolean) => {
    loadingRequest.current?.abort();
    const controller = new AbortController();
    loadingRequest.current = controller;
    if (showLoading) setLoading(true);
    setLoadError("");
    try {
      if (showLoading && await recoverReceipt(controller.signal).catch(() => false)) {
        setReview(null);
        setReason("");
        setError("");
      }
      const result = await request<ShuttleAdminResponse>(undefined, undefined, controller.signal);
      if (controller.signal.aborted) return null;
      if (!Array.isArray(result.drafts) || !Array.isArray(result.activeDrafts) || !Array.isArray(result.requests) || !Array.isArray(result.history) || typeof result.scheduleVersion !== "string") throw new Error(requestFailed);
      setData(result);
      return result;
    } catch (failure) {
      if (!controller.signal.aborted) setLoadError(failure instanceof ShuttleRequestError ? failure.message : requestFailed);
      return null;
    } finally {
      if (loadingRequest.current === controller) {
        loadingRequest.current = null;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
  }, [recoverReceipt, request]);

  useEffect(() => {
    if (!active) return;
    void reload(true);
    return () => loadingRequest.current?.abort();
  }, [active, reload]);

  const hasUnfinishedRequests = Boolean(data?.requests.some(item => refreshableStates.has(item.state)));
  useEffect(() => {
    if (!active) return;
    const refresh = () => {
      if (document.visibilityState !== "hidden" && !loadingRequest.current) void reload(false);
    };
    const timer = window.setInterval(refresh, hasUnfinishedRequests ? 8_000 : 45_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [active, hasUnfinishedRequests, reload]);

  useEffect(() => {
    if (!changedSinceOpening) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changedSinceOpening]);

  async function perform(operation: () => Promise<void>, draftOperation = false) {
    if (actionBusy.current) return;
    actionBusy.current = true;
    setBusy(true);
    setError("");
    try { await operation(); }
    catch (failure) {
      if (draftOperation && failure instanceof ShuttleRequestError) {
        if (failure.issues.length) setIssues(failure.issues);
        if (failure.status === 409) setConflict(true);
      }
      setError(failure instanceof ShuttleRequestError ? failure.message : requestFailed);
    } finally {
      actionBusy.current = false;
      setBusy(false);
    }
  }

  function select(input: ShuttleDraftInput, stored?: StoredShuttleDraft, selection?: ShuttleRecordSelection) {
    const next = () => {
      const saved = stored ? shuttleDraftInput(stored.draft) : input;
      setEdit({
        input, revision: stored?.revision ?? 0, saved: JSON.stringify(saved), selection,
        opened: selection?.source === "published" ? JSON.stringify(input) : undefined,
      });
      setIssues([]); setConflict(false); setError(""); setNotice(""); setReason("");
      setDraftNotice("");
      if (window.matchMedia?.("(max-width: 699px)").matches) {
        requestAnimationFrame(() => {
          const heading = editorHeading.current;
          heading?.focus({ preventScroll: true });
          heading?.scrollIntoView({ block: "start" });
        });
      }
    };
    if (changedSinceOpening) setDiscard(() => next);
    else next();
  }

  function cancelReview() {
    setReview(null);
    setError("");
    setAwaitingReceipt(false);
    setReason("");
  }

  function focusIssue(issue: ShuttleAdminIssue) {
    const id = shuttleIssueFocusId(issue, edit?.input);
    requestAnimationFrame(() => (document.getElementById(id) ?? document.getElementById("shuttle-admin-draft-name"))?.focus());
  }

  function reviewIssue(issue: ShuttleAdminIssue) {
    cancelReview();
    focusIssue(issue);
  }

  function previewDraft(trigger: HTMLButtonElement | null) {
    if (!edit) return;
    const draft = shuttleDraftFromInput(edit.input);
    void perform(async () => {
      const { preview } = await request<{ preview: ShuttleAdminPreview }>({ action: "preview", draft });
      setIssues(preview.issues);
      setReview({ target: { kind: "publish", id: draft.id, expectedRevision: edit.revision }, preview, trigger, sourceUrl: draft.kind === "special" ? draft.sourceUrl : undefined });
    }, true);
  }

  function previewTarget(target: ShuttleAdminTarget, trigger: HTMLButtonElement) {
    const draft = target.kind === "cancel" ? data?.activeDrafts.find(item => item.id === target.id) : undefined;
    const targetVersion = target.kind === "restore" ? data?.history.find(item => item.id === target.historyId)?.previousScheduleVersion : undefined;
    void perform(async () => {
      const { preview } = await request<{ preview: ShuttleAdminPreview }>({ action: "preview", target });
      setReason("");
      setReview({ target, preview, targetVersion, trigger, sourceUrl: draft?.kind === "special" ? draft.sourceUrl : undefined });
    });
  }

  function saveDraft() {
    if (!edit || conflict) return;
    setDraftNotice("");
    void perform(async () => {
      const { item } = await request<{ item: StoredShuttleDraft }>({ action: "save-draft", draft: shuttleDraftFromInput(edit.input), expectedRevision: edit.revision });
      const input = shuttleDraftInput(item.draft);
      setEdit({ input, revision: item.revision, saved: JSON.stringify(input), selection: { id: item.id, source: "draft" } });
      setConflict(false);
      setIssues([]);
      setDraftNotice("초안을 저장했습니다.");
      await reload(false);
    }, true);
  }

  function compareConflict(trigger: HTMLButtonElement) {
    if (!edit) return;
    void perform(async () => {
      const result = await request<{ item: StoredShuttleDraft | null }>(undefined, new URLSearchParams({ draftId: edit.input.id }));
      if (result?.item === undefined || (result.item && result.item.id !== edit.input.id)) throw new ShuttleRequestError(requestFailed, 0);
      setConflictReview({ latest: result.item, trigger });
    });
  }

  function resolveConflict(keepMine: boolean) {
    if (!edit || !conflictReview) return;
    const { latest } = conflictReview;
    if (latest) {
      const saved = shuttleDraftInput(latest.draft);
      setEdit({ input: keepMine ? edit.input : saved, revision: latest.revision, saved: JSON.stringify(saved), selection: { id: latest.id, source: "draft" } });
    } else {
      const { input } = edit;
      const id = crypto.randomUUID();
      const copy = input.kind === "special"
        ? { ...input, id, rows: input.rows.map(row => ({ ...row, id: crypto.randomUUID() })) }
        : { ...input, id, profiles: input.profiles.map(profile => ({ ...profile, id: crypto.randomUUID() })) };
      setEdit({ input: copy, revision: 0, saved: "" });
    }
    setConflictReview(null);
    setConflict(false);
    setIssues([]);
    setError("");
    setDraftNotice(!keepMine ? "최신 초안을 불러왔습니다."
      : "작성 내용을 유지했습니다. 초안을 저장한 뒤 발행 미리보기를 다시 확인하세요.");
    void reload(false);
    requestAnimationFrame(() => editorHeading.current?.focus());
  }

  function resolvePendingReceipt() {
    const pending = pendingReceipt.current ?? getPendingReceipt(storageKey);
    if (!pending) return;
    void perform(async () => {
      const result = await request<{ request: ShuttleAdminRequestSummary | null }>({ action: "resolve-unreceived", idempotencyKey: pending.key });
      if (result?.request === undefined) throw new ShuttleRequestError(requestFailed, 0);
      savePendingReceipt(null);
      if (result.request) {
        setNotice(`요청 ${result.request.id} · ${shuttleRequestStatusNames[result.request.state]}`);
        await reload(false);
      } else {
        setNotice("접수되지 않은 요청을 종료했습니다. 시간표를 다시 미리보고 새 요청을 제출할 수 있습니다.");
      }
      cancelReview();
    });
  }

  function confirmReview() {
    if (!review || !reason.trim()) return;
    const { kind, ...target } = review.target;
    const body = { action: kind, ...target, scheduleVersion: review.preview.scheduleVersion, ownershipRevision: review.preview.ownershipRevision,
      reviewFingerprint: review.preview.reviewFingerprint, reason: reason.trim() };
    void perform(async () => {
      const fingerprint = await payloadFingerprint(body);
      const pending = pendingReceipt.current ?? getPendingReceipt(storageKey);
      if (pending && pending.fingerprint !== fingerprint) {
        if (!await recoverReceipt()) throw new ShuttleRequestError("이전에 제출한 요청을 먼저 확인해 주세요. 미접수 요청은 종료한 뒤 새로 제출할 수 있습니다.", 0);
        await reload(false);
        cancelReview();
        return;
      }
      const receipt = pending ?? { fingerprint, key: crypto.randomUUID() };
      savePendingReceipt(receipt);
      try {
        const result = await request<{ request: ShuttleAdminRequestSummary }>({ ...body, idempotencyKey: receipt.key });
        savePendingReceipt(null);
        setNotice(`요청 ${result.request.id} · ${shuttleRequestStatusNames[result.request.state]}`);
        await reload(false);
        cancelReview();
      } catch (failure) {
        if (failure instanceof ShuttleRequestError && [400, 404, 409].includes(failure.status)) {
          if (!pending || failure.code === "REQUEST_KEY_CLOSED") savePendingReceipt(null);
          setAwaitingReceipt(false);
          if (failure.status === 409) {
            setReview(null);
            if (failure.code === "DRAFT_CONFLICT") setConflict(true);
          }
          if (failure.issues.length) {
            setReview({ ...review, preview: { ...review.preview, issues: failure.issues } });
            if (review.target.kind === "publish") setIssues(failure.issues);
          }
          throw failure;
        }
        setAwaitingReceipt(true);
        throw new ShuttleRequestError(receiptUnclear, 0);
      }
    });
  }

  const latestPublication = data?.history.find(item => item.scheduleVersion === data.scheduleVersion)?.createdAt ?? data?.activePublishedAt;
  const blockedReason = !data?.publishingEnabled ? "현재 이 환경에서 시간표 발행을 사용할 수 없습니다."
    : review?.target.kind === "publish" && conflict ? "최신 초안을 확인하고 다시 비교하세요."
    : review?.target.kind === "publish" && (!edit?.revision || dirty) ? "초안을 저장한 뒤 다시 미리보기 하세요." : undefined;
  const receiptRecovery = hasPendingReceipt && <div className="space-y-2">
    <p className="text-sm">이미 접수된 요청은 상태를 표시합니다. 미접수 요청은 같은 키로 뒤늦게 접수되지 않도록 종료합니다.</p>
    <Button variant="secondary" disabled={busy} onClick={resolvePendingReceipt}>이전 요청 확인 후 정리</Button>
  </div>;
  const editorError = !review && !deleteOpen && !withdrawId && !conflictReview && error;

  return <section className="admin-shuttle">
    <header className="admin-content-heading">
      <div>
        <h2>셔틀 시간표 관리</h2>
        {data && <div className="admin-shuttle-version">
          <p>활성 시간표 <code title={data.scheduleVersion}>{shortScheduleVersion(data.scheduleVersion)}</code></p>
          {latestPublication && <p>최근 발행 <time dateTime={latestPublication}>{new Date(latestPublication).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} KST</time></p>}
        </div>}
      </div>
      <div className="admin-content-actions">
        {data && <>
          <Button disabled={busy} onClick={() => select(newShuttleDraft("special"))}>새 특별운행</Button>
          <Button variant="secondary" disabled={busy} onClick={() => select(newShuttleDraft("regular"))}>새 정규 시간표</Button>
        </>}
        <Button variant="ghost" disabled={loading} onClick={() => { void reload(true); }}>목록 다시 불러오기</Button>
      </div>
    </header>
    {loading && <p role="status">셔틀 시간표를 확인하는 중입니다.</p>}
    {loadError && <p className="admin-content-error" role="alert">{loadError}</p>}
    {notice && <p role="status" className="break-words">{notice}</p>}
    {!review && receiptRecovery}
    {data && <>
      {!data.publishingEnabled && <p className="admin-shuttle-status" role="status">이 환경에서는 초안 저장과 미리보기를 사용할 수 있습니다.</p>}
      <div className="admin-content-workspace">
        <ShuttleScheduleRecords data={data} selection={edit?.selection} busy={busy} onSelect={(draft, source, stored) => select(shuttleDraftInput(draft), stored, { id: draft.id, source })} onReview={previewTarget} onRetry={id => {
          void perform(async () => {
            const result = await request<{ request: ShuttleAdminRequestSummary }>({ action: "retry", id });
            setNotice(`요청 ${result.request.id} · ${shuttleRequestStatusNames[result.request.state]}`);
            await reload(false);
          });
        }} onWithdraw={setWithdrawId} />
        <div className="min-w-0" aria-busy={busy}>
          {!edit && editorError && <p className="admin-content-error" role="alert">{editorError}</p>}
          {edit ? <form className="admin-content-preview admin-shuttle-editor" noValidate onSubmit={event => {
            event.preventDefault();
            const submitter = (event.nativeEvent as SubmitEvent).submitter;
            previewDraft(submitter instanceof HTMLButtonElement ? submitter : event.currentTarget.querySelector('button[type="submit"]'));
          }}>
            <h3 ref={editorHeading} tabIndex={-1}>{edit.input.kind === "special" ? "특별운행 초안" : "정규 시간표 초안"}</h3>
            <fieldset disabled={busy} className="min-w-0 border-0 p-0">
              <ShuttleScheduleDraftForm draft={edit.input} issues={issues} onChange={input => { setEdit({ ...edit, input }); setIssues([]); setDraftNotice(""); }} />
              {(editorError || draftNotice || conflict || issues.length > 0) && <div className="grid gap-2">
                {editorError && <p className="admin-content-error" role="alert">{editorError}</p>}
                {draftNotice && <p role="status">{draftNotice}</p>}
                {conflict && <div className="grid justify-items-start gap-2">
                  <p>작성 내용은 보존했습니다. 최신 초안을 확인하고 다시 비교하세요.</p>
                  <Button variant="secondary" onClick={event => compareConflict(event.currentTarget)}>최신 초안과 비교</Button>
                </div>}
                {issues.length > 0 && <ul className="admin-content-error" aria-label="입력 오류">
                  {issues.map((issue, index) => <li key={`${issue.code}-${issue.rowId}-${issue.date}-${index}`}>
                    {issue.date ? `${issue.date} · ` : ""}{issue.message} <Button variant="ghost" onClick={() => focusIssue(issue)}>입력으로 이동</Button>
                  </li>)}
                </ul>}
              </div>}
              <div className="admin-content-actions admin-shuttle-editor-actions">
                <Button variant="secondary" disabled={conflict} onClick={saveDraft}>초안 저장</Button>
                <Button type="submit">비교 미리보기</Button>
                {edit.selection?.source === "draft" && edit.revision > 0 && <Button variant="ghost" disabled={conflict} onClick={() => setDeleteOpen(true)}>초안 삭제</Button>}
              </div>
            </fieldset>
          </form> : <p className="admin-content-empty">목록에서 초안이나 게시 시간표를 열거나 새 시간표를 작성하세요.</p>}
        </div>
      </div>
    </>}
    {active && review && <ShuttleScheduleReview preview={review.preview} kind={review.target.kind} sourceUrl={review.sourceUrl} targetVersion={review.targetVersion} includeRegular={review.target.kind === "restore" ? review.target.includeRegular : undefined} blocked={blockedReason} reason={reason} busy={busy} error={error} awaitingReceipt={awaitingReceipt} receiptRecovery={receiptRecovery} returnFocusTo={review.trigger} onChangeReason={setReason} onClose={() => { if (!busy) cancelReview(); }} onConfirm={confirmReview} onIssue={review.target.kind === "publish" ? reviewIssue : undefined} />}
    {active && edit && conflictReview && <ShuttleDraftConflict latest={conflictReview.latest ? shuttleDraftInput(conflictReview.latest.draft) : null} mine={edit.input} trigger={conflictReview.trigger} onClose={() => setConflictReview(null)} onUseLatest={() => resolveConflict(false)} onKeepMine={() => resolveConflict(true)} />}
    <Modal isOpen={active && Boolean(discard)} title="저장하지 않은 변경 사항" onClose={() => setDiscard(null)}>
      <p>다른 시간표를 열면 현재 작성 중인 내용이 사라집니다.</p>
      <div className="admin-content-actions"><Button variant="secondary" onClick={() => setDiscard(null)}>계속 편집</Button><Button variant="danger" onClick={() => { discard?.(); setDiscard(null); }}>저장하지 않고 이동</Button></div>
    </Modal>
    <Modal isOpen={active && deleteOpen} title="초안 삭제" onClose={() => { if (!busy) setDeleteOpen(false); }}>
      <p>선택한 초안을 삭제합니다. 현재 게시 시간표는 유지됩니다.</p>
      {error && <p className="admin-content-error" role="alert">{error}</p>}
      <div className="admin-content-actions">
        <Button disabled={busy} variant="secondary" onClick={() => setDeleteOpen(false)}>닫기</Button>
        <Button disabled={busy || !edit || conflict} variant="danger" onClick={() => { if (edit) void perform(async () => {
          await request({ action: "delete-draft", id: edit.input.id, expectedRevision: edit.revision });
          setDeleteOpen(false);
          setEdit(null);
          setConflict(false);
          setIssues([]);
          setNotice("초안을 삭제했습니다.");
          await reload(false);
        }, true); }}>삭제 확인</Button>
      </div>
    </Modal>
    <Modal isOpen={active && Boolean(withdrawId)} title="대기 중인 발행 요청 철회" onClose={() => { if (!busy) setWithdrawId(""); }}>
      <p className="break-words">아직 처리되지 않은 요청 {withdrawId}를 철회합니다.</p>
      {error && <p className="admin-content-error" role="alert">{error}</p>}
      <div className="admin-content-actions">
        <Button disabled={busy} variant="secondary" onClick={() => setWithdrawId("")}>닫기</Button>
        <Button disabled={busy || !withdrawId} variant="danger" onClick={() => { void perform(async () => {
          const result = await request<{ request: ShuttleAdminRequestSummary }>({ action: "withdraw", id: withdrawId });
          setWithdrawId("");
          setNotice(`요청 ${result.request.id} · ${shuttleRequestStatusNames[result.request.state]}`);
          await reload(false);
        }); }}>철회 확인</Button>
      </div>
    </Modal>
  </section>;
}
