import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { Button } from "@/app/components/Button";
import { Modal } from "@/app/components/Modal";
import type { ShuttleAdminDraft, ShuttleAdminHistory, ShuttleAdminIssue, ShuttleAdminLegacyRegular, ShuttleAdminPreview, ShuttleAdminRecordPage,
  ShuttleAdminRecordQuery, ShuttleAdminRequestSummary, ShuttleAdminResponse, ShuttleAdminTarget, StoredShuttleDraft,
} from "@/types/shuttle-admin";
import { getAdminErrorMessage, readAdminApiResponse } from "./AdminSubmissionDetail";
import { ShuttleDraftConflict } from "./ShuttleDraftConflict";
import { newShuttleDraft, shuttleDraftFromInput, shuttleDraftInput, shuttleIssueFocusId, shuttleRouteName, ShuttleScheduleDraftForm, type ShuttleDraftInput } from "./ShuttleScheduleDraftForm";
import { ShuttleScheduleRecords, shortScheduleVersion, shuttleRequestStatusNames, type ShuttleRecordSelection } from "./ShuttleScheduleRecords";
import { ShuttleScheduleReview } from "./ShuttleScheduleReview";
import "@/app/styles/m3/admin-shuttle.css";

type Edit = { input: ShuttleDraftInput; revision: number; saved: string; opened?: string; selection?: ShuttleRecordSelection };
type ReviewTarget = ShuttleAdminTarget | { kind: "publish"; id: string; expectedRevision: number };
type Review = { target: ReviewTarget; preview: ShuttleAdminPreview; trigger: HTMLButtonElement | null; sourceUrl?: string; targetVersion?: string };
type PendingReceipt = { key: string; fingerprint: string };
type EditorReturn = { trigger: HTMLButtonElement | null; source?: ShuttleRecordSelection["source"] | "legacy"; id?: string; top: number };

const endpoint = "/api/admin/shuttle-schedules";
const requestFailed = "셔틀 시간표 요청을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.";
const receiptUnclear = "발행 요청 접수 여부를 확인하지 못했습니다. 같은 요청으로 다시 확인해 주세요.";
const refreshableStates = new Set(["queued", "processing", "verifying", "delayed"]);
const historyStates = new Set(["verifying", "published", "superseded", "delayed"]);
const schoolShuttleGuide = "https://www.syu.ac.kr/school-life/school-bus/";
const watchLimit = 50;

function watchableState(state: string) {
  return state === "failed" || refreshableStates.has(state);
}

function hasPendingWatches(ids: Set<string>, records: Map<string, ShuttleAdminRequestSummary>) {
  for (const id of ids) if (records.get(id)?.state !== "failed") return true;
  return false;
}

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
  const [publishedReadError, setPublishedReadError] = useState<{ id: string; message: string }>();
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
  const [mobileEditorOpen, setMobileEditorOpen] = useState(false);
  const [trackedRequests, setTrackedRequests] = useState<ShuttleAdminRequestSummary[]>([]);
  const [trackedHistory, setTrackedHistory] = useState<ShuttleAdminHistory[]>([]);
  const [watchingPending, setWatchingPending] = useState(false);
  const [trackingError, setTrackingError] = useState(false);
  const [recordsRevision, setRecordsRevision] = useState(0);
  const [historyRevision, setHistoryRevision] = useState(0);
  const actionBusy = useRef(false);
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const editorReturn = useRef<EditorReturn | null>(null);
  const loadingRequest = useRef<AbortController | null>(null);
  const trackingRequest = useRef<AbortController | null>(null);
  const lastKnownRequests = useRef(new Map<string, ShuttleAdminRequestSummary>());
  const watchedIds = useRef(new Set<string>());
  const pendingHistory = useRef(new Map<string, ShuttleAdminRequestSummary>());
  const storageKey = `shuttle-admin-receipt:${user.uid}`;
  const pendingReceipt = useRef<PendingReceipt | null>(null);
  const request = useShuttleApi(user, onAccessLost);
  const serializedInput = edit && JSON.stringify(edit.input);
  const dirty = edit !== null && serializedInput !== edit.saved;
  const changedSinceOpening = edit !== null && serializedInput !== (edit.opened ?? edit.saved);

  const track = useCallback((items: ShuttleAdminRequestSummary[]) => {
    if (!items.length) return;
    const records = lastKnownRequests.current;
    let historyChanged = false;
    for (const item of items) {
      const previous = records.get(item.id);
      if (previous && !watchableState(previous.state) && watchableState(item.state)) continue;
      if (historyStates.has(item.state) && item.state !== previous?.state) {
        pendingHistory.current.set(item.id, item);
        historyChanged = true;
      }
      records.delete(item.id);
      records.set(item.id, item);
      watchedIds.current.delete(item.id);
      if (watchableState(item.state)) watchedIds.current.add(item.id);
    }
    for (const [id, item] of records) {
      if (records.size <= watchLimit) break;
      if (!refreshableStates.has(item.state)) {
        records.delete(id);
        watchedIds.current.delete(id);
      }
    }
    setTrackedRequests([...records.values()]);
    setWatchingPending(hasPendingWatches(watchedIds.current, records));
    if (historyChanged) setHistoryRevision(value => value + 1);
  }, []);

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
    track([result.request]);
    setNotice(`요청 ${result.request.id} · ${shuttleRequestStatusNames[result.request.state]}`);
    return true;
  }, [request, savePendingReceipt, storageKey, track]);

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
      const result = await request<ShuttleAdminResponse>(undefined, new URLSearchParams({ view: "workbench" }), controller.signal);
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

  const loadRecords = useCallback(async ({ section, routeId, date, publicationStatus, cursor }: ShuttleAdminRecordQuery, signal: AbortSignal) => {
    const params = new URLSearchParams({ section });
    if (routeId) params.set("routeId", routeId);
    if (date) params.set("date", date);
    if (publicationStatus) params.set("publicationStatus", publicationStatus);
    if (cursor) params.set("cursor", cursor);
    const knownAtRead = section === "requests" ? new Map(lastKnownRequests.current) : undefined;
    const page = await request<ShuttleAdminRecordPage>(undefined, params, signal);
    if (page.section !== section || !Array.isArray(page.items) || (page.nextCursor !== null && typeof page.nextCursor !== "string")) throw new Error(requestFailed);
    if (!signal.aborted && page.section === "requests" && knownAtRead) {
      const current = lastKnownRequests.current;
      track(page.items.filter(item => {
        const known = current.get(item.id);
        if (!watchableState(item.state)) return Boolean(known && watchableState(known.state));
        return known === knownAtRead.get(item.id);
      }));
    }
    if (!signal.aborted && page.section === "history") {
      for (const item of page.items) {
        if (item.verificationState !== "verifying" && item.verificationState !== "delayed") continue;
        const known = lastKnownRequests.current.get(item.requestId);
        if (!known || refreshableStates.has(known.state)) watchedIds.current.add(item.requestId);
      }
      setWatchingPending(hasPendingWatches(watchedIds.current, lastKnownRequests.current));
    }
    return page;
  }, [request, track]);

  const refreshTracked = useCallback(async () => {
    if (trackingRequest.current) return;
    const controller = new AbortController();
    trackingRequest.current = controller;
    const initial = new Map(lastKnownRequests.current);
    // Updating an entry moves it to the end so active IDs above the API cap take turns.
    const pendingIds = [...watchedIds.current].slice(0, watchLimit);
    const params = new URLSearchParams({ view: "tracked" });
    for (const id of pendingIds) params.append("requestId", id);
    try {
      const result = await request<{ requests: ShuttleAdminRequestSummary[] }>(undefined, params, controller.signal);
      if (controller.signal.aborted) return;
      if (!Array.isArray(result.requests)) throw new Error(requestFailed);
      const current = lastKnownRequests.current;
      const updates = result.requests.filter(item => current.get(item.id) === initial.get(item.id));
      const changedVersion = updates.some(item => item.scheduleVersion && item.scheduleVersion !== initial.get(item.id)?.scheduleVersion);
      const returned = new Set(result.requests.map(item => item.id));
      for (const id of pendingIds) {
        if (!returned.has(id) && current.get(id) === initial.get(id)) watchedIds.current.delete(id);
      }
      track(updates);
      setWatchingPending(hasPendingWatches(watchedIds.current, current));
      if (changedVersion && !loadingRequest.current) void reload(false);

      // A settled row can become eligible behind the current history cursor.
      const historyReads = new Map([...pendingHistory.current].slice(0, watchLimit));
      if (historyReads.size) {
        const historyParams = new URLSearchParams({ view: "history-summaries" });
        for (const id of historyReads.keys()) historyParams.append("requestId", id);
        const result = await request<{ history: ShuttleAdminHistory[] }>(undefined, historyParams, controller.signal);
        if (controller.signal.aborted) return;
        if (!Array.isArray(result.history)) throw new Error(requestFailed);
        const accepted = new Set<string>();
        for (const [id, item] of historyReads) {
          if (pendingHistory.current.get(id) !== item) continue;
          accepted.add(id);
          pendingHistory.current.delete(id);
        }
        const entries = result.history.filter(item => accepted.has(item.requestId));
        if (entries.length) setTrackedHistory(previous => {
          const summaries = new Map(previous.map(item => [item.id, item]));
          for (const item of entries) {
            summaries.delete(item.id);
            summaries.set(item.id, item);
          }
          return [...summaries.values()].slice(-watchLimit);
        });
      }
      setTrackingError(false);
    } catch {
      if (!controller.signal.aborted) setTrackingError(true);
    } finally {
      if (trackingRequest.current === controller) trackingRequest.current = null;
    }
  }, [reload, request, track]);

  useEffect(() => {
    if (!active) return;
    void reload(true);
    return () => loadingRequest.current?.abort();
  }, [active, reload]);

  useEffect(() => {
    if (!active) return;
    const refresh = () => {
      if (document.visibilityState !== "hidden" && !loadingRequest.current) void reload(false);
    };
    const timer = window.setInterval(refresh, 45_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [active, reload]);

  useEffect(() => {
    if (!active) return;
    const refresh = () => { if (document.visibilityState !== "hidden") void refreshTracked(); };
    refresh();
    const timer = window.setInterval(refresh, watchingPending ? 8_000 : 45_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [active, watchingPending, refreshTracked]);

  useEffect(() => () => {
    trackingRequest.current?.abort();
    trackingRequest.current = null;
  }, [active, refreshTracked]);

  useEffect(() => {
    if (!changedSinceOpening) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changedSinceOpening]);

  async function perform(operation: () => Promise<void>, draftOperation = false, reportError: (message: string) => void = setError) {
    if (actionBusy.current) return;
    actionBusy.current = true;
    setBusy(true);
    setError("");
    setPublishedReadError(undefined);
    try { await operation(); }
    catch (failure) {
      if (draftOperation && failure instanceof ShuttleRequestError) {
        if (failure.issues.length) setIssues(failure.issues);
        if (failure.status === 409) setConflict(true);
      }
      reportError(failure instanceof ShuttleRequestError ? failure.message : requestFailed);
    } finally {
      actionBusy.current = false;
      setBusy(false);
    }
  }

  function openMobileEditor() {
    setMobileEditorOpen(true);
    if (!window.matchMedia?.("(max-width: 699px)").matches) return;
    requestAnimationFrame(() => {
      editorHeading.current?.focus({ preventScroll: true });
      editorHeading.current?.scrollIntoView({ block: "start" });
    });
  }

  function returnToList() {
    setMobileEditorOpen(false);
    if (!window.matchMedia?.("(max-width: 699px)").matches) return;
    requestAnimationFrame(() => {
      const previous = editorReturn.current;
      if (previous) window.scrollTo({ top: previous.top, behavior: "instant" });
      const replacement = previous?.id && [...document.querySelectorAll<HTMLButtonElement>("[data-shuttle-record-id]")].find(button =>
        button.dataset.shuttleRecordId === previous.id && button.dataset.shuttleRecordSource === previous.source && button.getClientRects().length > 0);
      const target = previous?.trigger?.isConnected && previous.trigger.getClientRects().length > 0 ? previous.trigger : replacement;
      (target || document.getElementById("shuttle-records-heading"))?.focus({ preventScroll: true });
    });
  }

  function select(input: ShuttleDraftInput, stored?: StoredShuttleDraft, selection?: ShuttleRecordSelection, trigger?: HTMLButtonElement, legacyId?: string) {
    const next = () => {
      const saved = stored ? shuttleDraftInput(stored.draft) : input;
      setEdit({
        input, revision: stored?.revision ?? 0, saved: JSON.stringify(saved), selection,
        opened: selection?.source === "published" ? JSON.stringify(input) : undefined,
      });
      setIssues([]); setConflict(false); setError(""); setNotice(""); setReason("");
      setPublishedReadError(undefined);
      setDraftNotice("");
      editorReturn.current = { trigger: trigger ?? null, source: legacyId ? "legacy" : selection?.source, id: legacyId ?? selection?.id, top: window.scrollY };
      openMobileEditor();
    };
    if (changedSinceOpening) setDiscard(() => next);
    else next();
  }

  function selectRecord(draft: ShuttleAdminDraft, source: ShuttleRecordSelection["source"], stored?: StoredShuttleDraft, trigger?: HTMLButtonElement) {
    const selection = { id: draft.id, source };
    if (source === "draft") {
      select(shuttleDraftInput(draft), stored, selection, trigger);
      return;
    }
    void perform(async () => {
      const { item } = await request<{ item: StoredShuttleDraft | null }>(undefined, new URLSearchParams({ draftId: draft.id }));
      if (item === undefined || (item && item.id !== draft.id)) throw new Error(requestFailed);
      select(shuttleDraftInput(draft), item ?? undefined, selection, trigger);
    }, false, message => {
      setPublishedReadError({ id: draft.id, message });
      requestAnimationFrame(() => trigger?.focus({ preventScroll: true }));
    });
  }

  function copyLegacy({ id, routeId, origin, season, dayGroup, times }: ShuttleAdminLegacyRegular, trigger: HTMLButtonElement) {
    if (!times.length) return;
    const name = `${shuttleRouteName(routeId)} ${season === "semester" ? "학기 중" : "방학"} 시간표`;
    const input = shuttleDraftInput({ kind: "regular", id: crypto.randomUUID(), name, profiles: [
      { id: crypto.randomUUID(), routeId, origin, season, dayGroup, times, startDate: "", endDate: "" },
    ] });
    select(input, undefined, undefined, trigger, id);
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
      setReview({ target: { kind: "publish", id: draft.id, expectedRevision: edit.revision }, preview, trigger, sourceUrl: draft.kind === "special" ? draft.sourceUrl : schoolShuttleGuide });
    }, true);
  }

  function previewTarget(target: ShuttleAdminTarget, trigger: HTMLButtonElement) {
    const draft = target.kind === "cancel" ? data?.activeDrafts.find(item => item.id === target.id) : undefined;
    const targetVersion = target.kind === "restore" ? data?.history.find(item => item.id === target.historyId)?.previousScheduleVersion : undefined;
    void perform(async () => {
      const { preview } = await request<{ preview: ShuttleAdminPreview }>({ action: "preview", target });
      setReason("");
      setReview({ target, preview, targetVersion: preview.previousScheduleVersion ?? targetVersion, trigger, sourceUrl: draft?.kind === "special" ? draft.sourceUrl : undefined });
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
      setRecordsRevision(value => value + 1);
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
    setRecordsRevision(value => value + 1);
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
        track([result.request]);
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
        track([result.request]);
        setRecordsRevision(value => value + 1);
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

  const latestPublication = data?.latestShuttlePublishedAt;
  const historyRefresh = JSON.stringify([data?.scheduleVersion, latestPublication, historyRevision]);
  const blockedReason = !data?.publishingEnabled ? "현재 이 환경에서 시간표 발행을 사용할 수 없습니다."
    : review?.target.kind === "publish" && conflict ? "최신 초안을 확인하고 다시 비교하세요."
    : review?.target.kind === "publish" && (!edit?.revision || dirty) ? "초안을 저장한 뒤 다시 미리보기 하세요." : undefined;
  const receiptRecovery = hasPendingReceipt && <div className="space-y-2">
    <p className="text-sm">이미 접수된 요청은 상태를 표시합니다. 미접수 요청은 같은 키로 뒤늦게 접수되지 않도록 종료합니다.</p>
    <Button variant="secondary" disabled={busy} onClick={resolvePendingReceipt}>이전 요청 확인 후 정리</Button>
  </div>;
  const editorError = !review && !deleteOpen && !withdrawId && !conflictReview && error;
  const delayedRequests = trackedRequests.filter(request => request.state === "queued" && request.queueDelayed);

  return <section className="admin-shuttle">
    <header className="admin-content-heading">
      <div>
        <h2>셔틀 시간표 관리</h2>
        {data && <div className="admin-shuttle-version">
          <p>활성 시간표 <code title={data.scheduleVersion}>{shortScheduleVersion(data.scheduleVersion)}</code></p>
          {latestPublication && <p>최근 셔틀 발행 <time dateTime={latestPublication}>{new Date(latestPublication).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} KST</time></p>}
        </div>}
      </div>
      <div className="admin-content-actions">
        {data && <>
          <Button disabled={busy} onClick={event => select(newShuttleDraft("special"), undefined, undefined, event.currentTarget)}>새 특별운행</Button>
          <Button variant="secondary" disabled={busy} onClick={event => select(newShuttleDraft("regular"), undefined, undefined, event.currentTarget)}>새 정규 시간표</Button>
          {edit && !mobileEditorOpen && <Button variant="ghost" className="admin-shuttle-mobile-only" onClick={openMobileEditor}>편집기로 이동</Button>}
        </>}
        <Button variant="ghost" disabled={loading} onClick={() => { setRecordsRevision(value => value + 1); void reload(true); void refreshTracked(); }}>목록 다시 불러오기</Button>
      </div>
    </header>
    {loading && <p role="status">셔틀 시간표를 확인하는 중입니다.</p>}
    {loadError && <p className="admin-content-error" role="alert">{loadError}</p>}
    {trackingError && <p role="status">발행 요청 상태를 갱신하지 못했습니다.</p>}
    {data?.publishingEnabled && delayedRequests.length > 0 && <div className="admin-shuttle-status grid gap-2" role="status">
      <strong>셔틀 발행 요청 {delayedRequests.length}건이 10분 이상 대기 중입니다.</strong>
      <p>새 요청을 만들지 마세요. 목록을 새로 고쳐 아직 대기 중인지 확인하세요.</p>
      {data.manualWorkflowAvailable && !trackingError && <>
        <p>실행 권한이 있으면 최신 main의 CI 성공을 확인하세요.{" "}
          <a className="underline" href="https://github.com/syu-kr/campus.syu.kr/actions/workflows/publish-shuttle-admin.yml"
            target="_blank" rel="noopener noreferrer">GitHub 발행 워크플로 열기</a></p>
        <p>Run workflow에서 main을 선택하고 <code>request_id</code>에 아래 요청 ID를 한 번에 하나씩 입력하세요. 비우면 전체 대기열이 처리됩니다.</p>
        <ul>{delayedRequests.map(item => <li key={item.id}><code className="select-all break-all">{item.id}</code></li>)}</ul>
      </>}
    </div>}
    {notice && <p role="status" className="break-words">{notice}</p>}
    {!review && receiptRecovery}
    {data && <>
      {!data.publishingEnabled && <p className="admin-shuttle-status" role="status">이 환경에서는 초안 저장과 미리보기를 사용할 수 있습니다.</p>}
      <div className={`admin-content-workspace admin-shuttle-workspace${mobileEditorOpen ? " admin-shuttle-workspace--editing" : ""}`}>
        <div className="admin-shuttle-list-pane">
          <ShuttleScheduleRecords data={{ ...data, requests: trackedRequests, history: trackedHistory }} selection={edit?.selection} busy={busy} onSelect={selectRecord}
            onCopyLegacy={copyLegacy} loadRecords={loadRecords} recordsRevision={recordsRevision} historyRefresh={historyRefresh}
            publishedReadError={publishedReadError} onReview={previewTarget} onRetry={id => {
              void perform(async () => {
                const result = await request<{ request: ShuttleAdminRequestSummary }>({ action: "retry", id });
                track([result.request]);
                setRecordsRevision(value => value + 1);
                setNotice(`요청 ${result.request.id} · ${shuttleRequestStatusNames[result.request.state]}`);
              });
            }} onWithdraw={setWithdrawId} />
        </div>
        <div className="admin-shuttle-editor-pane" aria-busy={busy}>
          {edit && <Button variant="ghost" className="admin-shuttle-mobile-only mb-2" onClick={returnToList}>목록으로</Button>}
          {!edit && editorError && <p className="admin-content-error" role="alert">{editorError}</p>}
          {edit ? <form className="admin-content-preview admin-shuttle-editor" noValidate onSubmit={event => {
            event.preventDefault();
            const submitter = (event.nativeEvent as SubmitEvent).submitter;
            previewDraft(submitter instanceof HTMLButtonElement ? submitter : event.currentTarget.querySelector('button[type="submit"]'));
          }}>
            <h3 ref={editorHeading} tabIndex={-1}>{edit.input.kind === "special" ? "특별운행 초안" : "정규 시간표 초안"}</h3>
            {edit.input.kind === "regular" && <p className="admin-shuttle-meta">학교 안내를 확인해 적용 기간을 입력하세요. <a href={schoolShuttleGuide} className="underline" target="_blank" rel="noopener noreferrer">학교 스쿨버스 안내</a></p>}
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
          </form> : <p className="admin-dashboard-help text-sm">목록에서 초안이나 게시 시간표를 열거나 새 시간표를 작성하세요.</p>}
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
          setRecordsRevision(value => value + 1);
          returnToList();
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
          track([result.request]);
          setRecordsRevision(value => value + 1);
          setNotice(`요청 ${result.request.id} · ${shuttleRequestStatusNames[result.request.state]}`);
        }); }}>철회 확인</Button>
      </div>
    </Modal>
  </section>;
}
