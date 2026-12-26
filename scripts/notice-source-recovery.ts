import type { CrawlSourceHealth, DailyCrawlDataFile } from "../lib/crawl-data-contract";
import { DAILY_PUSH_SOURCES } from "../lib/server/daily-push-announcements";
import { dailyPushSlotForDate, isDailyPushSourceFresh, koreaDateKey, type DailyPushSlot } from "../lib/server/daily-push-slot";

type SourceHealth = Partial<Record<DailyCrawlDataFile, CrawlSourceHealth>>;
export type NoticeRecoveryFile = typeof DAILY_PUSH_SOURCES[keyof typeof DAILY_PUSH_SOURCES];

const MINUTE_MS = 60_000;
const REQUIRED_FILES = Object.values(DAILY_PUSH_SOURCES);

interface NoticeSourceRecoveryPlan {
  slot: DailyPushSlot;
  files: NoticeRecoveryFile[];
  finishBy: number;
}

export function planNoticeSourceRecovery(health: SourceHealth, now: Date): NoticeSourceRecoveryPlan | undefined {
  const time = now.getTime();
  if (!Number.isFinite(time)) return undefined;
  const slot = dailyPushSlotForDate(koreaDateKey(now));
  if (!slot) return undefined;

  const earlyMealTime = slot.scheduledAt - 163 * MINUTE_MS;
  const startBefore = slot.scheduledAt - 30 * MINUTE_MS;
  if (time < earlyMealTime || time >= startBefore) return undefined;

  const files = REQUIRED_FILES.filter(file => !isDailyPushSourceFresh(health[file], slot, time));
  if (!files.length) return undefined;
  return { slot, files, finishBy: slot.scheduledAt - 5 * MINUTE_MS };
}

export async function recoverNoticeSources(options: {
  read: () => Promise<{ revision: number; health: SourceHealth }>;
  collect: (files: NoticeRecoveryFile[], shouldStart: () => boolean) => Promise<SourceHealth>;
  activate: (input: { expectedRevision: number; files: NoticeRecoveryFile[]; finishBy: number; health: SourceHealth }) => Promise<boolean>;
  now: () => Date;
}) {
  const before = await options.read();
  const plan = planNoticeSourceRecovery(before.health, options.now());
  if (!plan) return "skipped" as const;

  // The staging adapter calls this before each child. It never activates data itself.
  const inWindow = () => options.now().getTime() < plan.finishBy;
  if (!inWindow()) return "expired" as const;
  let missedStart = false;
  const health = await options.collect(plan.files, () => {
    const current = options.now().getTime();
    const eligible = current >= plan.slot.scheduledAt - 163 * MINUTE_MS
      && current < plan.slot.scheduledAt - 30 * MINUTE_MS;
    missedStart ||= !eligible;
    return eligible;
  });
  if (missedStart || !inWindow()) return "expired" as const;
  const finishedAt = options.now().getTime();
  if (!REQUIRED_FILES.every(file => isDailyPushSourceFresh(health[file], plan.slot, finishedAt))) {
    return "sources-unavailable" as const;
  }

  const current = await options.read();
  if (current.revision !== before.revision) return "superseded" as const;
  if (!inWindow()) return "expired" as const;
  const activated = await options.activate({ expectedRevision: before.revision, files: plan.files, finishBy: plan.finishBy, health });
  if (!activated) return "superseded" as const;
  return inWindow() ? "activated" as const : "late-confirmation" as const;
}
