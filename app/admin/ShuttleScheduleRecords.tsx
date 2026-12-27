import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/app/components/Button";
import { matchesShuttleAdminDraft, matchesShuttleAdminRecord, matchesShuttleAdminRegularScope } from "@/lib/shuttle-admin-record-scope";
import { findRegularWeekday, matchesRegularWeekday, shuttleDate, shuttleKoreaDate } from "@/lib/shuttle-regular";
import { formatShuttleAdditionalService, getShuttleDayStatus, getShuttleScheduleType, isReplacementSpecialPeriod } from "@/lib/shuttle-schedule";
import type { ShuttleRegularProfile, ShuttleScheduleType, ShuttleSpecialPeriod } from "@/types/transit";
import type { ShuttleAdminDraft, ShuttleAdminHistory, ShuttleAdminLegacyRegular, ShuttleAdminRecordPage, ShuttleAdminRecordQuery, ShuttleAdminRecordScope, ShuttleAdminRequestKind, ShuttleAdminRequestState, ShuttleAdminRequestSummary, ShuttleAdminResponse, ShuttleAdminRouteId, ShuttleAdminTarget, StoredShuttleDraft } from "@/types/shuttle-admin";
import { ShuttleFilterSelect, shuttleOriginName, shuttleRouteName, shuttleRouteOptions } from "./ShuttleScheduleDraftForm";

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
const historyStatusOptions = publicationStatusOptions.filter(({ value }) =>
  ["all", "verifying", "published", "superseded", "delayed"].includes(value));
const timetableKinds = [
  { value: "all", label: "모든 유형" }, { value: "special", label: "특별운행" }, { value: "regular", label: "정규 시간표" },
];
const sections = [
  { id: "drafts", label: "시간표" }, { id: "requests", label: "발행 요청" }, { id: "history", label: "발행 이력" },
] as const;
const runningStates = new Set<ShuttleAdminRequestState>(["queued", "processing", "verifying", "delayed"]);
const additionalServiceRoutes = { hwarangdae: "shuttle-0", byeollae: "shuttle-2" } as const;
const scheduleTypeNames = {
  mondayToThursday: "학기 중 월~목", friday: "학기 중 금요일",
  mondayToThursdayVacation: "방학 월~목", fridayVacation: "방학 금요일",
} satisfies Record<ShuttleScheduleType, string>;
const groupSize = 20;

export type ShuttleRecordSelection = { id: string; source: "draft" | "published" };
type RecordSection = ShuttleAdminRecordQuery["section"];
type PageItem = StoredShuttleDraft | ShuttleAdminRequestSummary | ShuttleAdminHistory;
type RecordLoader = (query: ShuttleAdminRecordQuery, signal: AbortSignal) => Promise<ShuttleAdminRecordPage>;
type OperatingStatus = keyof typeof operatingStatusNames;
type CataloguePolicy = ShuttleAdminResponse["cataloguePolicy"];
type Scope = { routeId?: ShuttleAdminRouteId; date: string };
type Occurrence = { routeId: string; date: string; suspended?: boolean };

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

function describeDraft(draft: ShuttleAdminDraft, scope: Scope) {
  const type = draft.kind === "special" ? "특별운행" : "정규 시간표";
  if (draft.kind === "special") {
    const rows = draft.rows.filter(row => matchesRoute(scope, row.routeId) && (!scope.date || row.dates.includes(scope.date)));
    const routes = [...new Set(rows.map(row => shuttleRouteName(row.routeId)))].join(", ");
    return [type, routes, scope.date || formatDates(rows.flatMap(row => row.dates))].filter(Boolean).join(" · ");
  }
  const profiles = draft.profiles.filter(profile => matchesShuttleAdminRegularScope(profile, scope));
  const routes = [...new Set(profiles.map(profile => shuttleRouteName(profile.routeId)))].join(", ");
  const ranges = [...new Set(profiles.map(profile => profile.startDate + "~" + profile.endDate))].join(", ");
  return [type, routes, scope.date || ranges].filter(Boolean).join(" · ");
}

function describeRecord(record: ShuttleAdminRecordScope) {
  const { routeDates } = record;
  if (!routeDates && !record.regularScopes?.length) {
    return [record.routeIds.map(shuttleRouteName).join(", "), formatDates(record.dates)].filter(Boolean).join(" · ");
  }
  return record.routeIds.map(routeId => {
    const dates = formatDates((routeDates ?? []).filter(pair => pair.routeId === routeId).map(pair => pair.date));
    const ranges = [...new Set(record.regularScopes?.filter(scope => scope.routeId === routeId)
      .map(scope => scope.startDate === scope.endDate ? scope.startDate : `${scope.startDate} ~ ${scope.endDate}`))].join(", ");
    return [shuttleRouteName(routeId), dates, ranges].filter(Boolean).join(" ");
  }).join(" · ");
}

function matchesRoute(scope: Scope, routeId: string) {
  return !scope.routeId || scope.routeId === routeId;
}

function nextOrLastRegularDate(profile: ShuttleRegularProfile, today: string) {
  const startDate = profile.startDate > today ? profile.startDate : today;
  return findRegularWeekday({ ...profile, startDate }) ?? findRegularWeekday(profile, "end");
}

type CatalogueStatus = { status: OperatingStatus[]; firstDate: string; ended: boolean };

function catalogueStatus(occurrences: Occurrence[], scope: Scope, today: string, policy: CataloguePolicy, fallback?: OperatingStatus): CatalogueStatus {
  const dates = occurrences.map(item => item.date).sort();
  const firstDate = scope.date || dates.find(date => date >= today) || dates.at(-1) || "";
  const ended = firstDate ? firstDate < today : fallback === "ended";
  if (ended) return { status: ["ended"], firstDate, ended };
  if (!policy) return { status: [fallback ?? "unconfirmed"], firstDate, ended };
  if (!firstDate || !scope.date && firstDate > today) return { status: ["scheduled"], firstDate, ended };
  const day = getShuttleDayStatus({ dateString: firstDate, specialPeriods: policy.calendar, holidays: policy.holidays, now: new Date(policy.nowIso) });
  const statuses = occurrences.filter(item => item.date === firstDate).map((item): OperatingStatus => {
    if (day.operationStatus === "exception") {
      return day.serviceExceptions.some(exception => exception.routeId === item.routeId) ? "exception" : "closed";
    }
    if (day.operationStatus !== "regular") return day.operationStatus;
    return item.suspended ? "closed" : firstDate > today ? "scheduled" : "active";
  });
  return { status: [...new Set(statuses)], firstDate, ended };
}

function draftOccurrences(draft: ShuttleAdminDraft, scope: Scope, today: string): Occurrence[] {
  if (draft.kind === "special") return draft.rows.filter(row => matchesRoute(scope, row.routeId))
    .flatMap(row => row.dates.filter(date => !scope.date || scope.date === date)
      .map(date => ({ routeId: row.routeId, date, suspended: row.mode === "suspend" })));
  return draft.profiles.filter(profile => matchesShuttleAdminRegularScope(profile, scope))
    .flatMap(profile => {
      const date = scope.date || nextOrLastRegularDate(profile, today);
      return date ? [{ routeId: profile.routeId, date }] : [];
    });
}

function archiveRouteIds(period: ShuttleSpecialPeriod) {
  if (period.routes.includes("all") || period.daytimeIntervals) return shuttleRouteOptions.map(route => route.value);
  return [...new Set([...period.routes, ...(period.additionalServices ?? []).map(service => additionalServiceRoutes[service.destination])])];
}

function archiveOccurrences(period: ShuttleSpecialPeriod, scope: Scope, policy: CataloguePolicy): Occurrence[] {
  return archiveRouteIds(period).filter(routeId => matchesRoute(scope, routeId)).flatMap(routeId => {
    const replacement = period.replacementSchedules?.[routeId];
    return period.applicableDates.filter(date => !scope.date || scope.date === date)
      .map(date => {
        const key = !Array.isArray(replacement) && replacement && policy
          ? getShuttleScheduleType(new Date(date + "T12:00:00+09:00"), policy.calendar) : null;
        const times = Array.isArray(replacement) ? replacement : key ? replacement?.[key] : undefined;
        return { routeId, date, suspended: isReplacementSpecialPeriod(period) && Array.isArray(times) && times.length === 0 };
      });
  });
}

type PageState = { key: string; items: PageItem[]; nextCursor: string | null; headKey: string; headCursor: string | null; hasOlderPages: boolean };

function compareHistoryNewest(left: PageItem, right: PageItem) {
  if (!("requestId" in left) || !("requestId" in right)) return 0;
  const byDate = right.createdAt.localeCompare(left.createdAt);
  if (byDate || left.id === right.id) return byDate;
  return left.id > right.id ? -1 : 1;
}

function useRecordPages(loader: RecordLoader | undefined, query: ShuttleAdminRecordQuery | null, revision: number, historyRefresh: string) {
  const key = JSON.stringify([query, revision]);
  const headKey = query?.section === "history" ? historyRefresh : "";
  const saved = useRef<Partial<Record<RecordSection, PageState>>>({});
  const [pages, setPages] = useState<Partial<Record<RecordSection, PageState>>>({});
  const [pendingKey, setPendingKey] = useState("");
  const [errorKey, setErrorKey] = useState("");
  const active = useRef<AbortController | null>(null);
  const attemptedHead = useRef("");
  const entry = query ? pages[query.section] : undefined;
  const page = entry?.key === key ? entry : undefined;

  const readPage = useCallback((cursor: string | undefined, requestedHead: string) => {
    if (!loader || !query || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    if (!cursor) attemptedHead.current = JSON.stringify([key, requestedHead]);
    setPendingKey(key);
    setErrorKey("");
    void loader({ ...query, ...(cursor ? { cursor } : {}) }, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      if (result.section !== query.section || !Array.isArray(result.items)) throw new Error("Invalid shuttle record page");
      const savedPage = saved.current[query.section];
      const previous = savedPage?.key === key ? savedPage : undefined;
      const refreshingHistory = !cursor && query.section === "history" ? previous : undefined;
      const knownItems = cursor ? previous?.items ?? [] : refreshingHistory?.items ?? [];
      const itemsById = new Map(knownItems.map(item => [item.id, item]));
      const sameHeadBoundary = refreshingHistory?.headCursor === result.nextCursor
        || result.items.some(item => itemsById.has(item.id));
      for (const item of result.items) itemsById.set(item.id, item);
      const items = [...itemsById.values()];
      if (result.section === "history") items.sort(compareHistoryNewest);
      const next = {
        key, items, headKey: cursor ? previous?.headKey ?? requestedHead : requestedHead,
        headCursor: cursor ? previous?.headCursor ?? null : result.nextCursor,
        hasOlderPages: Boolean(cursor || refreshingHistory?.hasOlderPages),
        // A disjoint new head may have unseen rows before the old tail.
        nextCursor: refreshingHistory?.hasOlderPages && sameHeadBoundary
          ? refreshingHistory.nextCursor : result.nextCursor === cursor ? null : result.nextCursor,
      };
      saved.current = { ...saved.current, [query.section]: next };
      setPages(saved.current);
    }).catch(() => {
      if (!controller.signal.aborted) setErrorKey(key);
    }).finally(() => {
      if (active.current === controller) {
        active.current = null;
        setPendingKey("");
      }
    });
  }, [key, loader, query]);

  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
    attemptedHead.current = "";
    setPendingKey("");
  }, [readPage]);

  useEffect(() => {
    if (!loader || !query || pendingKey || attemptedHead.current === JSON.stringify([key, headKey])) return;
    const previous = saved.current[query.section];
    if (previous?.key !== key || previous.headKey !== headKey) readPage(undefined, headKey);
  }, [headKey, key, loader, pendingKey, query, readPage]);

  return { page, loading: pendingKey === key, error: errorKey === key, fetchPage: (cursor?: string) => readPage(cursor, headKey) };
}

function mergeRequests(historical: ShuttleAdminRequestSummary[], live: ShuttleAdminRequestSummary[]) {
  const current = new Map(live.map(item => [item.id, item]));
  const known = new Set(historical.map(item => item.id));
  return [...historical.map(item => {
    const updated = current.get(item.id);
    if (!updated) return item;
    const finished = item.state !== "failed" && !runningStates.has(item.state);
    return finished && (updated.state === "failed" || runningStates.has(updated.state)) ? item : updated;
  }), ...live.filter(item => !known.has(item.id))];
}

function safeSource(url?: string) {
  if (!url) return undefined;
  try {
    const source = new URL(url);
    return source.protocol === "https:" && !source.username && !source.password ? source.href : undefined;
  } catch { return undefined; }
}

function BoundedCatalogueRows({ count, children }: { count: number; children: (limit: number) => ReactNode }) {
  const [limit, setLimit] = useState(groupSize);
  return <>
    {children(limit)}
    {count > limit && <Button variant="secondary" onClick={() => setLimit(value => value + groupSize)}>
      시간표 더 보기 ({count - limit}건)
    </Button>}
  </>;
}

type PublishedCard = CatalogueStatus & ({ draft: ShuttleAdminDraft } | { period: ShuttleSpecialPeriod });

function ArchiveSchedule({ period, scope, status }: { period: ShuttleSpecialPeriod; scope: Scope; status: OperatingStatus[] }) {
  const routes = archiveRouteIds(period).filter(routeId => matchesRoute(scope, routeId));
  const source = safeSource(period.sourceUrl);
  const routeNames = routes.map(shuttleRouteName).join(", ");
  return <details className="admin-shuttle-archive">
    <summary>
      <strong>{period.name}</strong>
      <span>{["특별운행 · 읽기 전용", ...status.map(value => operatingStatusNames[value])].join(" · ")}</span>
      <span>{[routeNames, scope.date || formatDates(period.applicableDates)].filter(Boolean).join(" · ")}</span>
    </summary>
    {period.description && <p>{period.description}</p>}
    {period.daytimeIntervals && <p>{period.daytimeIntervals.changeTime} 이전 {period.daytimeIntervals.beforeMinutes}분 간격, 이후 {period.daytimeIntervals.afterMinutes}분 간격</p>}
    {period.addedTimes?.length ? <p>추가 출발 {period.addedTimes.join(" · ")}</p> : null}
    {routes.map(routeId => {
      const replacement = period.replacementSchedules?.[routeId];
      if (Array.isArray(replacement)) return <p key={routeId}>{shuttleRouteName(routeId)} · {replacement.length ? replacement.join(" · ") : "운휴"}</p>;
      return Object.entries(replacement ?? {}).map(([kind, times]) => Array.isArray(times) &&
        <p key={routeId + kind}>{shuttleRouteName(routeId)} · {scheduleTypeNames[kind as ShuttleScheduleType]} · {times.length ? times.join(" · ") : "운휴"}</p>);
    })}
    {period.additionalServices?.filter(service => matchesRoute(scope, additionalServiceRoutes[service.destination])).map((service, index) => {
      const formatted = formatShuttleAdditionalService(service, "ko");
      return <p key={index}>{formatted.value}</p>;
    })}
    {source && <a className="admin-content-preview-link inline-flex min-h-12 items-center underline underline-offset-4" href={source} target="_blank" rel="noopener noreferrer">공지 원문 보기</a>}
  </details>;
}

export function ShuttleScheduleRecords({ data, selection, busy, onSelect, onReview, onRetry, onWithdraw, onCopyLegacy, loadRecords, recordsRevision = 0,
  historyRefresh = "", publishedReadError }: {
  data: ShuttleAdminResponse;
  selection?: ShuttleRecordSelection;
  busy: boolean;
  onSelect: (draft: ShuttleAdminDraft, source: ShuttleRecordSelection["source"], stored?: StoredShuttleDraft, trigger?: HTMLButtonElement) => void;
  onReview: (target: ShuttleAdminTarget, trigger: HTMLButtonElement) => void;
  onRetry: (requestId: string) => void;
  onWithdraw: (requestId: string) => void;
  onCopyLegacy?: (item: ShuttleAdminLegacyRegular, trigger: HTMLButtonElement) => void;
  loadRecords?: RecordLoader;
  recordsRevision?: number;
  historyRefresh?: string;
  publishedReadError?: { id: string; message: string };
}) {
  const tabId = useId();
  const [section, setSection] = useState<RecordSection>("drafts");
  const [date, setDate] = useState("");
  const [routeId, setRouteId] = useState<ShuttleAdminRouteId>();
  const [status, setStatus] = useState("all");
  const [kind, setKind] = useState("all");
  const [publicationStatus, setPublicationStatus] = useState<Partial<Record<RecordSection, ShuttleAdminRequestState>>>({});
  const [includeRegular, setIncludeRegular] = useState(false);
  const [endedOpen, setEndedOpen] = useState(false);
  const selectedPublicationState = publicationStatus[section];
  const showDrafts = status === "all" || status === "draft";
  const showPublished = status !== "draft";
  const scope = { routeId, date };
  const query = useMemo<ShuttleAdminRecordQuery | null>(() => section === "drafts" && !showDrafts ? null : ({
    section, ...(routeId ? { routeId } : {}), ...(date ? { date } : {}),
    ...(selectedPublicationState ? { publicationStatus: selectedPublicationState } : {}),
  }), [date, routeId, section, selectedPublicationState, showDrafts]);
  const { page, loading, error, fetchPage } = useRecordPages(loadRecords, query, recordsRevision, historyRefresh);
  const filterKey = JSON.stringify([routeId, date, status, kind]);
  const policy = data.cataloguePolicy;
  const today = shuttleKoreaDate(policy && Number.isFinite(Date.parse(policy.nowIso)) ? new Date(policy.nowIso) : new Date());
  const matchesKind = (draft: ShuttleAdminDraft) => kind === "all" || kind === draft.kind;
  const selected = (id: string, source: ShuttleRecordSelection["source"]) => selection?.id === id && selection.source === source;
  const acceptsStatus = (value: CatalogueStatus) => status === "all" || status === "published" || value.status.some(item => item === status);
  const drafts = (loadRecords ? page?.items.filter((item): item is StoredShuttleDraft => "draft" in item) ?? [] : data.drafts)
    .filter(item => matchesKind(item.draft) && matchesShuttleAdminDraft(item.draft, scope));
  const published: PublishedCard[] = showPublished ? [
    ...data.activeDrafts.flatMap(draft => {
      if (!matchesKind(draft)) return [];
      const occurrences = draftOccurrences(draft, scope, today);
      if (!occurrences.length) return [];
      const entry = catalogueStatus(occurrences, scope, today, policy, data.activeStatuses?.[draft.id]);
      return acceptsStatus(entry) ? [{ ...entry, draft }] : [];
    }),
    ...(kind === "regular" ? [] : data.archivedSpecials ?? []).flatMap(period => {
      const occurrences = archiveOccurrences(period, scope, policy);
      if (!occurrences.length) return [];
      const entry = catalogueStatus(occurrences, scope, today, policy, period.endDate < today ? "ended" : "scheduled");
      return acceptsStatus(entry) ? [{ ...entry, period }] : [];
    }),
  ] : [];
  const current = published.filter(item => !item.ended).sort((a, b) => a.firstDate.localeCompare(b.firstDate));
  const ended = published.filter(item => item.ended).sort((a, b) => b.firstDate.localeCompare(a.firstDate));
  const forceEndedOpen = Boolean(date || status === "ended");
  const legacySeason = date && policy ? getShuttleScheduleType(new Date(date + "T12:00:00+09:00"), policy.calendar) : null;
  const legacy = (data.legacyRegular ?? []).filter(item => kind !== "special" && matchesRoute(scope, item.routeId)
    && (!date || matchesRegularWeekday(item.dayGroup, date) && (!legacySeason || item.season === (legacySeason.endsWith("Vacation") ? "vacation" : "semester"))));
  const historyStates = new Map(data.requests.map(request => [request.id, request.state]));
  const matchesPublicationStatus = (state?: ShuttleAdminRequestState) => !selectedPublicationState || selectedPublicationState === state;
  const requests = (loadRecords
    ? mergeRequests(page?.items.filter((item): item is ShuttleAdminRequestSummary => "state" in item) ?? [], data.requests)
    : data.requests).filter(request => matchesShuttleAdminRecord(request, scope) && matchesPublicationStatus(request.state));
  const pendingRequests = requests.filter(item => runningStates.has(item.state) || item.state === "failed")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  const pastRequests = requests.filter(item => !runningStates.has(item.state) && item.state !== "failed");
  const historyPage = page?.items.filter((item): item is ShuttleAdminHistory => "requestId" in item) ?? [];
  const historyItems = loadRecords
    ? section === "history" && selectedPublicationState && data.history.length
      ? [...new Map([...data.history, ...historyPage].map(item => [item.id, item])).values()].sort(compareHistoryNewest)
      : historyPage
    : data.history;
  const history = historyItems
    .flatMap(item => {
      const tracked = historyStates.get(item.requestId);
      const settled = tracked === "published" || tracked === "superseded";
      const state = item.verificationState === undefined || settled && runningStates.has(item.verificationState)
        || tracked === "delayed" && item.verificationState === "verifying" ? tracked : item.verificationState;
      return matchesShuttleAdminRecord(item, scope) && matchesPublicationStatus(state) ? [{ item, state }] : [];
    });
  const hasLegacyDates = (record: ShuttleAdminRecordScope) => Boolean(date && routeId && record.routeDates === undefined && !record.regularScopes?.length
    && record.dates.length > 1 && record.routeIds.length > 1);

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offsets = { ArrowLeft: (index + sections.length - 1) % sections.length, ArrowRight: (index + 1) % sections.length, Home: 0, End: sections.length - 1 };
    const next = offsets[event.key as keyof typeof offsets];
    if (next === undefined) return;
    event.preventDefault();
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }

  function renderPublished(items: PublishedCard[], group: string) {
    return <BoundedCatalogueRows key={group + filterKey} count={items.length}>{limit => <ul>
      {items.slice(0, limit).map(item => {
        if ("period" in item) return <li key={"archive-" + item.period.id}><ArchiveSchedule period={item.period} scope={scope} status={item.status} /></li>;
        const { draft } = item;
        const stored = drafts.find(record => record.id === draft.id) ?? data.drafts.find(record => record.id === draft.id);
        const readError = publishedReadError?.id === draft.id ? publishedReadError.message : undefined;
        const errorId = readError ? `${tabId}-read-${draft.id}` : undefined;
        return <li key={draft.id}>
          <button type="button" disabled={busy} aria-pressed={selected(draft.id, "published")} aria-describedby={errorId}
            data-shuttle-record-source="published" data-shuttle-record-id={draft.id}
            onClick={event => onSelect(draft, "published", stored, event.currentTarget)}>
            <strong>{draft.name}</strong><span>{["게시됨", ...item.status.map(value => operatingStatusNames[value])].join(" · ")}</span>
            <span>{describeDraft(draft, scope)}</span>
          </button>
          {readError && <p id={errorId} className="admin-content-error" role="alert">{readError}</p>}
          {draft.kind === "special" && !item.ended && <Button variant="ghost" disabled={busy} onClick={event => onReview({ kind: "cancel", id: draft.id }, event.currentTarget)}>게시 취소 미리보기</Button>}
        </li>;
      })}
    </ul>}</BoundedCatalogueRows>;
  }

  function renderRequests(items: ShuttleAdminRequestSummary[], label: string) {
    return <ol tabIndex={0} aria-label={label} className="admin-shuttle-record-entries">{items.map(request => <li key={request.id} className="break-words">
      <strong>{shuttleRequestKindNames[request.kind]} · {shuttleRequestStatusNames[request.state]}</strong>
      <p>{request.reason}</p>
      <p className="text-sm">{describeRecord(request)}</p>
      {hasLegacyDates(request) && <p className="admin-shuttle-meta">이전 기록에는 노선별 날짜 정보가 없습니다.</p>}
      <time dateTime={request.createdAt} className="block text-sm">{formatKstTimestamp(request.createdAt)}</time>
      <small>요청 {request.id}</small>
      {request.state === "queued" && request.queueDelayed && <p className="text-sm">발행 대기 10분 경과</p>}
      {request.error && <p className="text-sm">{request.error}</p>}
      {request.state === "queued" && request.dispatchRetryable && <p className="text-sm">자동 발행 요청 전달에 실패했습니다.</p>}
      {(request.state === "failed" || request.state === "queued" && request.dispatchRetryable) && <>
        <Button variant="secondary" disabled={busy || !data.publishingEnabled} aria-describedby={data.publishingEnabled ? undefined : "shuttle-retry-disabled-" + request.id} onClick={() => onRetry(request.id)}>같은 요청 재시도</Button>
        {!data.publishingEnabled && <p id={"shuttle-retry-disabled-" + request.id} className="admin-shuttle-meta">이 환경에서는 발행이 비활성화되어 재시도할 수 없습니다.</p>}
      </>}
      {request.state === "queued" && <Button variant="ghost" disabled={busy} onClick={() => onWithdraw(request.id)}>발행 요청 철회</Button>}
    </li>)}</ol>;
  }

  const controls = loadRecords && query && <>
    {loading && <p role="status">목록을 불러오는 중입니다.</p>}
    {error && <p role="alert">목록을 불러오지 못했습니다.</p>}
    {page?.nextCursor && <Button variant="secondary" disabled={loading} onClick={() => fetchPage(page.nextCursor ?? undefined)}>더 보기</Button>}
    {error && !page?.nextCursor && <Button variant="secondary" onClick={() => fetchPage()}>다시 불러오기</Button>}
  </>;
  const recordIsLoading = Boolean(loadRecords && (!page && query || loading) && !error);

  return <aside className="admin-shuttle-records" aria-labelledby="shuttle-records-heading">
    <h3 id="shuttle-records-heading" tabIndex={-1}>셔틀 시간표 목록</h3>
    <div className="admin-shuttle-record-tabs" role="tablist" aria-label="셔틀 관리 목록">
      {sections.map((tab, index) => <button type="button" role="tab" key={tab.id} id={tabId + "-" + tab.id}
        aria-selected={section === tab.id} aria-controls={tabId + "-panel-" + tab.id} tabIndex={section === tab.id ? 0 : -1}
        onClick={() => setSection(tab.id)} onKeyDown={event => moveTab(event, index)}>{tab.label}</button>)}
    </div>
    {sections.filter(tab => tab.id !== section).map(tab => <div key={tab.id} hidden role="tabpanel"
      id={tabId + "-panel-" + tab.id} aria-labelledby={tabId + "-" + tab.id} />)}
    <div className="admin-content-list" role="tabpanel" id={tabId + "-panel-" + section} aria-labelledby={tabId + "-" + section}>
      <div className="admin-shuttle-filters">
        <ShuttleFilterSelect label="노선 필터" value={routeId ?? "all"} onChange={value => setRouteId(value === "all" ? undefined : value as ShuttleAdminRouteId)} options={[{ value: "all", label: "모든 노선" }, ...shuttleRouteOptions]} />
        <label><span>날짜 필터 (KST)</span><input type="date" value={date} onChange={event => setDate(shuttleDate(event.target.value) ? event.target.value : "")} /></label>
        {section === "drafts" ? <>
          <ShuttleFilterSelect label="시간표 유형 필터" value={kind} onChange={setKind} options={timetableKinds} />
          <ShuttleFilterSelect label="시간표 상태 필터" value={status} onChange={setStatus} options={statusOptions} />
        </> : <ShuttleFilterSelect label="발행 상태 필터" value={selectedPublicationState ?? "all"}
          onChange={value => setPublicationStatus(previous => ({ ...previous, [section]: value === "all" ? undefined : value as ShuttleAdminRequestState }))}
          options={section === "history" ? historyStatusOptions : publicationStatusOptions} />}
      </div>
      {section === "drafts" && <div className="admin-shuttle-catalogue">
        {showPublished && <section>
          <h4>게시 시간표 <span className="admin-shuttle-meta">{current.length}건</span></h4>
          <p className="admin-shuttle-meta">{date ? date + " 운행 상태 (KST)" : "오늘 운행 상태와 예정 시간표 (KST)"}</p>
          {current.length > 0 ? renderPublished(current, "current") : <p>조건에 맞는 적용 중·예정 시간표가 없습니다.</p>}
        </section>}
        {showDrafts && <section>
          <h4>초안{drafts.length > 0 && <span className="admin-shuttle-meta"> {drafts.length}건 불러옴</span>}</h4>
          {drafts.length > 0 ? <ul>
            {drafts.map(item => <li key={item.id}>
              <button type="button" disabled={busy} aria-pressed={selected(item.id, "draft")} data-shuttle-record-source="draft" data-shuttle-record-id={item.id}
                onClick={event => onSelect(item.draft, "draft", item, event.currentTarget)}>
                <strong>{item.draft.name || "제목 없는 초안"}</strong><span>{describeDraft(item.draft, scope)}</span><time dateTime={item.updatedAt}>{formatKstTimestamp(item.updatedAt)}</time>
              </button>
            </li>)}
          </ul> : !recordIsLoading && !error && !page?.nextCursor && <p>조건에 맞는 초안이 없습니다.</p>}
          {controls}
        </section>}
        {showPublished && ended.length > 0 && <details open={forceEndedOpen || endedOpen} onToggle={event => { if (!forceEndedOpen) setEndedOpen(event.currentTarget.open); }}>
          <summary>종료 시간표 <span className="admin-shuttle-meta">{ended.length}건</span></summary>
          {renderPublished(ended, "ended")}
        </details>}
        {showPublished && (status === "all" || status === "published") && legacy.length > 0 && <details>
          <summary>정규 기준표 <span className="admin-shuttle-meta">{legacy.length}개 편성</span></summary>
          <p className="admin-shuttle-meta">기준표를 정규 편성 초안으로 복사해 적용 날짜를 정할 수 있습니다.</p>
          {shuttleRouteOptions.map(route => {
            const entries = legacy.filter(item => item.routeId === route.value);
            return entries.length > 0 && <details key={route.value} className="admin-shuttle-legacy">
              <summary>{route.label}{data.managedRegularRouteIds?.some(routeId => routeId === route.value) && <span className="admin-shuttle-meta"> · 관리자 소유</span>}</summary>
              <ul>{entries.map(item => <li key={item.id}>
                <strong>{shuttleOriginName(item.origin)} · {item.season === "vacation" ? "방학" : "학기 중"} · {item.dayGroup === "friday" ? "금요일" : "월~목"}</strong>
                <p className="admin-shuttle-meta">{item.times.length ? item.times.join(" · ") : "편성 자료 없음"}</p>
                <Button variant="secondary" data-shuttle-record-source="legacy" data-shuttle-record-id={item.id}
                  disabled={busy || !onCopyLegacy || !item.times.length}
                  onClick={event => onCopyLegacy?.(item, event.currentTarget)}>편성 초안으로 복사</Button>
              </li>)}</ul>
            </details>;
          })}
        </details>}
      </div>}
      {section === "requests" && <div className="admin-shuttle-catalogue">
        {pendingRequests.length > 0 && <section><h4>처리 및 확인이 필요한 요청</h4>{renderRequests(pendingRequests, "처리 및 확인이 필요한 요청 목록")}</section>}
        {pastRequests.length > 0 && <section><h4>완료된 요청</h4>{renderRequests(pastRequests, "완료된 요청 목록")}</section>}
        {requests.length === 0 && !recordIsLoading && !error && !page?.nextCursor && <p>조건에 맞는 발행 요청이 없습니다.</p>}
        {controls}
      </div>}
      {section === "history" && <div className="admin-shuttle-catalogue">
        {history.length > 0 && <>
          <label className="admin-shuttle-restore-scope"><input type="checkbox" checked={includeRegular} onChange={event => setIncludeRegular(event.target.checked)} /><span>복원에 정규 편성 포함</span></label>
          <ol tabIndex={0} aria-label="발행 이력 목록" className="admin-shuttle-record-entries">{history.map(({ item, state }) => <li key={item.id} className="break-words">
            <strong>{shuttleRequestKindNames[item.kind]} · <time dateTime={item.createdAt}>{formatKstTimestamp(item.createdAt)}</time></strong>
            <p>{item.reason}</p>
            <p className="text-sm">관리자 {item.actorUid}</p>
            <p className="text-sm">{state ? shuttleRequestStatusNames[state] : "활성 전환 기록 · 검증 상태 미확인"}</p>
            <p className="text-sm">{describeRecord(item)}</p>
            {hasLegacyDates(item) && <p className="admin-shuttle-meta">이전 기록에는 노선별 날짜 정보가 없습니다.</p>}
            <p className="text-sm" title={item.previousScheduleVersion + " → " + item.scheduleVersion}>버전 {shortScheduleVersion(item.previousScheduleVersion)} → {shortScheduleVersion(item.scheduleVersion)}</p>
            <Button variant="secondary" disabled={busy} onClick={event => onReview({ kind: "restore", historyId: item.id, includeRegular }, event.currentTarget)}>이전 시간표 복원 미리보기</Button>
          </li>)}</ol>
        </>}
        {history.length === 0 && !recordIsLoading && !error && !page?.nextCursor && <p>조건에 맞는 발행 이력이 없습니다.</p>}
        {controls}
      </div>}
    </div>
  </aside>;
}
