import { readDailyCrawlDataSnapshot, type CrawlDataSnapshot } from "./crawl-data";
import { DAILY_PUSH_SOURCES, getDailyPushAnnouncementStats, type DailyPushAnnouncement } from "./daily-push-announcements";
import { buildDailyPushCopy, type DailyPushCopy } from "./daily-push-copy";
import { dailyPushWindow, type DailyPushSlot } from "./daily-push-slot";

export const PRODUCTION_DAILY_PUSH_ORIGIN = "https://campus.syu.kr";

interface DailyPushPayload extends DailyPushCopy {
  dataVersion: string;
}

type DailyPushOutcome = "sent" | "no-recipients" | "held" | "expired";
export type DailyPushRecord = {
  status: "prepared";
  payload: DailyPushPayload;
} | { status: "dispatching" | "already-processed" | DailyPushOutcome };

export interface DailyPushStore {
  read(): Promise<DailyPushRecord | undefined>;
  prepare(payload: DailyPushPayload): Promise<DailyPushRecord>;
  claim(): Promise<boolean>;
  finish(status: DailyPushOutcome): Promise<void>;
}

export interface ScheduledPushDeps {
  now: () => number;
  readSnapshot: (file: (typeof DAILY_PUSH_SOURCES)[keyof typeof DAILY_PUSH_SOURCES]) => Promise<CrawlDataSnapshot<DailyPushAnnouncement[]>>;
  buildCopy: typeof buildDailyPushCopy;
  store: DailyPushStore;
  send: (copy: DailyPushCopy, slot: DailyPushSlot) => Promise<"sent" | "no-recipients" | "held">;
}

export const dailyPushDefaults = {
  now: Date.now,
  readSnapshot: readDailyCrawlDataSnapshot<DailyPushAnnouncement[]>,
  buildCopy: buildDailyPushCopy,
};

export async function inspectDailyPushSources(slot: DailyPushSlot, deps: Pick<ScheduledPushDeps, "now" | "readSnapshot">) {
  const files = Object.entries(DAILY_PUSH_SOURCES);
  const snapshots = await Promise.all(files.map(([, file]) => deps.readSnapshot(file)));
  // The 05:17 and 10:17 crawls update meals. The evening full crawl refreshes notices.
  const earliest = Date.parse(`${slot.targetDate}T20:17:00+09:00`);
  const now = deps.now();
  const [first] = snapshots;
  const fresh = snapshots.every(snapshot => {
    const lastSuccess = Date.parse(snapshot.sourceHealth?.lastSuccessAt ?? "");
    return snapshot.source !== "bundled-fallback"
      && snapshot.source === first.source && snapshot.version === first.version
      && snapshot.sourceHealth?.status === "fresh"
      && lastSuccess >= earliest && lastSuccess <= now;
  });
  if (!fresh) return undefined;
  return {
    dataVersion: first.version,
    stats: snapshots.map((snapshot, index) => getDailyPushAnnouncementStats(snapshot.data, files[index][0], slot.targetDate)),
  };
}

export async function runScheduledDailyPush(slot: DailyPushSlot, deps: ScheduledPushDeps) {
  const initialWindow = dailyPushWindow(slot, deps.now());
  if (initialWindow !== "open") return initialWindow;

  let record = await deps.store.read();
  if (!record) {
    const data = await inspectDailyPushSources(slot, deps);
    if (!data) return "sources-unavailable" as const;
    const { copy } = await deps.buildCopy(data.stats, slot);
    if (dailyPushWindow(slot, deps.now()) !== "open") return "expired" as const;
    record = await deps.store.prepare({ ...copy, dataVersion: data.dataVersion });
  }
  if (record.status !== "prepared") return record.status;
  if (dailyPushWindow(slot, deps.now()) !== "open") return "expired" as const;
  if (!await deps.store.claim()) return "already-claimed" as const;

  // Once dispatch is claimed, failed acknowledgements could conceal a successful FCM send.
  let outcome: DailyPushOutcome = "held";
  try {
    outcome = dailyPushWindow(slot, deps.now()) === "open" ? await deps.send(record.payload, slot) : "expired";
  } catch {
    // The sender or FCM may already have accepted the request.
  }
  try {
    await deps.store.finish(outcome);
  } catch {
    return "record-unconfirmed" as const;
  }
  return outcome;
}

export function createDailyPushSender(origin: string | undefined, apiKey: string | undefined, fetcher = fetch) {
  const destination = new URL(origin || "");
  if (destination.protocol !== "https:" || destination.username || destination.password
    || destination.pathname !== "/" || destination.search || destination.hash || !apiKey) {
    throw new Error("Invalid daily push delivery configuration");
  }
  const endpoint = new URL("/api/notifications/send", destination);
  return async (copy: DailyPushCopy, slot: DailyPushSlot) => {
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": apiKey },
      body: JSON.stringify({ title: copy.title, body: copy.body, category: "daily-summary", url: "/academic/announcements", dedupeKey: slot.dedupeKey, scheduledFor: slot.koreaDate }),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(120_000),
    });
    if (!response.ok) return "held" as const;
    const result = await response.json();
    const { tokensCount, successCount, failureCount } = result?.data ?? {};
    if (result?.success !== true || ![tokensCount, successCount, failureCount].every(count => Number.isSafeInteger(count) && count >= 0)
      || failureCount !== 0 || tokensCount !== successCount) return "held" as const;
    return tokensCount > 0 ? "sent" as const : "no-recipients" as const;
  };
}
