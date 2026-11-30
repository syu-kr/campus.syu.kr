import type { ShuttleBusSchedule, ShuttleRegularProfile, ShuttleSpecialPeriods } from "./transit";

export const shuttleAdminRouteIds = ["shuttle-0", "shuttle-1", "shuttle-2"] as const;
export type ShuttleAdminRouteId = (typeof shuttleAdminRouteIds)[number];

export type ShuttleSpecialDraftRow = {
  id: string;
  routeId: ShuttleAdminRouteId;
  dates: string[];
  mode: "add" | "replace" | "suspend";
  times: string[];
};

export type ShuttleAdminDraft =
  | { id: string; kind: "special"; name: string; nameEn?: string; description?: string; sourceUrl: string; rows: ShuttleSpecialDraftRow[] }
  | { id: string; kind: "regular"; name: string; profiles: ShuttleRegularProfile[] };

export type StoredShuttleDraft = {
  id: string;
  revision: number;
  draft: ShuttleAdminDraft;
  updatedAt: string;
};

export type ShuttleRegularRestoreScope = Pick<ShuttleRegularProfile, "routeId" | "origin" | "season" | "dayGroup" | "startDate" | "endDate">;

export type ShuttleAdminRouteDate = { routeId: string; date: string };

export type ShuttleAdminRecordScope = {
  dates: string[];
  routeIds: string[];
  routeDates?: ShuttleAdminRouteDate[];
  regularScopes?: ShuttleRegularRestoreScope[];
};

export type ShuttleAdminCandidate = {
  buses: ShuttleBusSchedule[];
  calendar: ShuttleSpecialPeriods;
  specialIds: string[];
  regularRouteIds: string[];
  dates: string[];
  affectedRoutes: string[];
  regularDates?: string[];
  routeDates?: ShuttleAdminRouteDate[];
  regularScopes?: ShuttleRegularRestoreScope[];
};

export type ShuttleAdminRequestKind = "publish" | "cancel" | "restore";
export type ShuttleAdminRequestState = "queued" | "processing" | "verifying" | "published" | "superseded" | "conflict" | "elapsed" | "failed" | "delayed" | "withdrawn";

export type ShuttleAdminRequestSummary = ShuttleAdminRecordScope & {
  id: string;
  state: ShuttleAdminRequestState;
  kind: ShuttleAdminRequestKind;
  reason: string;
  actorUid: string;
  createdAt: string;
  error?: string;
  scheduleVersion?: string;
};

export type ShuttleAdminHistoryState = Extract<ShuttleAdminRequestState, "verifying" | "published" | "superseded" | "delayed">;

export type ShuttleAdminHistory = ShuttleAdminRecordScope & {
  id: string;
  requestId: string;
  kind: ShuttleAdminRequestKind;
  reason: string;
  actorUid: string;
  createdAt: string;
  verificationState?: ShuttleAdminHistoryState;
  previousScheduleVersion: string;
  scheduleVersion: string;
  snapshotVersion: string;
};

export type ShuttleAdminTarget =
  | { kind: "cancel"; id: string }
  | { kind: "restore"; historyId: string; includeRegular?: boolean };

export type ShuttleAdminIssue = {
  code: string;
  message: string;
  field?: string;
  rowId?: string;
  date?: string;
};

export type ShuttleAdminPreview = {
  scheduleVersion: string;
  ownershipRevision: number;
  reviewFingerprint: string;
  changes: { routeId: string; origin: ShuttleRegularProfile["origin"]; date: string; before: string[]; after: string[]; elapsed?: string[]; unconfirmed?: boolean }[];
  issues: ShuttleAdminIssue[];
  historicalDates?: string[];
};

export type ShuttleAdminResponse = {
  scheduleVersion: string;
  activePublishedAt?: string;
  drafts: StoredShuttleDraft[];
  requests: ShuttleAdminRequestSummary[];
  history: ShuttleAdminHistory[];
  activeDrafts: ShuttleAdminDraft[];
  activeStatuses?: Record<string, "scheduled" | "active" | "ended" | "unconfirmed" | "closed" | "exception">;
  publishingEnabled: boolean;
};
