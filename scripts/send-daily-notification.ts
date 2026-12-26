// scripts/send-daily-notification.ts
import { createHash } from "crypto";
import { readDailyCrawlDataJson } from "../lib/server/crawl-data";
import { DAILY_PUSH_SOURCES, getDailyPushAnnouncementStats, type DailyPushAnnouncement } from "../lib/server/daily-push-announcements";
import {
  buildDailyPushCopy,
  type AnnouncementStats,
  type DailyPushCopyResult,
} from "../lib/server/daily-push-copy";
import { createDailyPushSender, dailyPushDefaults, inspectDailyPushSources, PRODUCTION_DAILY_PUSH_ORIGIN, runScheduledDailyPush } from "../lib/server/daily-push-scheduled";
import { dailyPushSlotForDate, dailyPushWindow, type DailyPushSlot } from "../lib/server/daily-push-slot";
import { createDailyPushStore } from "../lib/server/daily-push-store";
import { admin, initializeScriptFirestore } from "./firebase-admin";

interface DailyNotificationContext {
  dedupeKey: string;
  koreaDate: string;
  targetDate: string;
}

interface KoreaDayWindow {
  dateKey: string;
}

async function getAnnouncementStats(
  targetWindow: KoreaDayWindow,
): Promise<AnnouncementStats[]> {
  return Promise.all(
    Object.entries(DAILY_PUSH_SOURCES).map(async ([category, filename]) => {
      try {
        const announcements = await readDailyCrawlDataJson<DailyPushAnnouncement[]>(filename);
        return getDailyPushAnnouncementStats(announcements, category, targetWindow.dateKey);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`${filename} 공지 JSON을 읽지 못했습니다: ${reason}`);
      }
    }),
  );
}

function completeDeliveryCounts(data: { tokensCount?: unknown; successCount?: unknown; failureCount?: unknown } | undefined) {
  const { tokensCount, successCount, failureCount } = data ?? {};
  if (typeof tokensCount !== "number" || !Number.isSafeInteger(tokensCount) || tokensCount < 0
    || successCount !== tokensCount || failureCount !== 0) return undefined;
  return { tokensCount, successCount, failureCount };
}

async function hasConfirmedDelivery(dedupeKey: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const db = await initializeScriptFirestore();
    const id = createHash("sha256").update(dedupeKey).digest("hex");
    const snapshot = await Promise.race([
      db.collection("notification_send_locks").doc(id).get(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Notification send lock read timed out")), 3_000);
      }),
    ]);
    const lock = snapshot.data();
    return lock?.status === "sent" && lock.dedupe_key === dedupeKey && !!completeDeliveryCounts(lock.data);
  } catch {
    console.warn("[daily-notification] Could not confirm prior delivery. Using the usual send API dedupe check.");
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function sendNotification(
  stats: AnnouncementStats[],
  context: DailyNotificationContext,
  copyResult: DailyPushCopyResult,
  legacySlot?: DailyPushSlot,
) {
  const apiUrl = process.env.API_URL;
  const apiKey = process.env.PUSH_API_KEY;

  if (!apiUrl) {
    throw new Error("API_URL 환경 변수가 필요합니다");
  }

  if (
    process.env.GITHUB_ACTIONS === "true" &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i.test(apiUrl)
  ) {
    throw new Error("GitHub Actions에서는 localhost API_URL을 사용할 수 없습니다");
  }

  if (!apiKey) {
    throw new Error("PUSH_API_KEY 환경 변수가 필요합니다");
  }

  // 한국 시간으로 변환
  const koreaTime = new Date().toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  // 공지사항 개수 정보
  const academic = stats.find((s) => s.category === "academic");
  const scholarship = stats.find((s) => s.category === "scholarship");

  const academicCount = academic?.count || 0;
  const scholarshipCount = scholarship?.count || 0;

  const { title, body } = copyResult.copy;

  // API 호출
  try {
    const requestBody = JSON.stringify({
      title,
      body,
      category: "daily-summary",
      url: "/academic/announcements",
      dedupeKey: context.dedupeKey,
      ...(legacySlot && dailyPushWindow(legacySlot, Date.now()) === "open" ? { legacyScheduledFor: legacySlot.koreaDate } : {}),
      timestamp: koreaTime,
      stats: {
        academic: academicCount,
        scholarship: scholarshipCount,
      },
    });

    // UTF-8 인코딩된 body의 정확한 길이 계산
    const bodyBuffer = Buffer.from(requestBody, "utf-8");

    const response = await fetch(`${apiUrl}/api/notifications/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": bodyBuffer.length.toString(),
        "x-api-key": apiKey,
      },
      body: requestBody,
      signal: AbortSignal.timeout(120_000),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Script] API 응답 오류:`, {
        status: response.status,
        statusText: response.statusText,
        body: errorText,
      });
      throw new Error(
        `API 응답: ${response.status} ${response.statusText} - ${errorText}`,
      );
    }

    const result = await response.json();
    const counts = result?.success === true ? completeDeliveryCounts(result.data) : undefined;
    if (!counts) {
      throw new Error("발송 API가 전체 처리 완료를 확인하지 못했습니다");
    }
    const { tokensCount, successCount, failureCount } = counts;

    console.log("✅ 알림 발송 성공:", JSON.stringify(result, null, 2));
    console.log(`   - 전체 토큰: ${tokensCount}`);
    console.log(`   - 성공: ${successCount}`);
    console.log(`   - 실패: ${failureCount}`);

    return result;
  } catch (error) {
    console.error("❌ 알림 발송 실패:", error);
    throw error;
  }
}

async function logNotificationRecord(
  stats: AnnouncementStats[],
  context: DailyNotificationContext,
  copyResult: DailyPushCopyResult,
) {
  const db = await initializeScriptFirestore();
  const recordId = createHash("sha256").update(context.dedupeKey).digest("hex");
  const expiresAt = admin.firestore.Timestamp.fromDate(
    new Date(Date.now() + 90 * 86400000),
  );

  const recordRef = db.collection("notifications_scheduled").doc(recordId);
  const created = await db.runTransaction(async transaction => {
    if ((await transaction.get(recordRef)).exists) return false;

    transaction.create(recordRef, {
      type: "daily-summary",
      dedupeKey: context.dedupeKey,
      koreaDate: context.koreaDate,
      targetDate: context.targetDate,
      dataSource: "public-data-json",
      timestamp: admin.firestore.Timestamp.now(),
      expires_at: expiresAt,
      stats: {
        academic: stats.find((s) => s.category === "academic")?.count || 0,
        scholarship: stats.find((s) => s.category === "scholarship")?.count || 0,
      },
      executedBy: "github-actions",
      status: "success",
      copySource: copyResult.source,
      aiModel: copyResult.model,
      promptVersion: copyResult.promptVersion,
      copyFallbackReason: copyResult.reason,
    });
    return true;
  });

  console.log(created ? "📝 Firestore에 기록 저장됨" : "📝 기존 예약 기록 유지");
}

interface DailyNotificationJobOptions {
  now?: Date;
  dryRun?: boolean;
  getStats?: typeof getAnnouncementStats;
  buildCopy?: typeof buildDailyPushCopy;
  send?: typeof sendNotification;
  logRecord?: typeof logNotificationRecord;
}

export async function runDailyNotificationJob(
  options: DailyNotificationJobOptions = {},
) {
  console.log("🚀 Daily Announcement Notification Job 시작\n");
  const now = options.now ?? new Date();
  const targetWindow = createPreviousKoreaDayWindow(now);
  const context = createDailyNotificationContext(now, targetWindow);
  const dryRun = options.dryRun ?? process.env.DRY_RUN === "true";
  console.log(`중복 방지 키: ${context.dedupeKey}`);
  console.log(`공지 기준일: ${context.targetDate}`);

  console.log("1️⃣ 공지사항 통계 조회 중...");
  const stats = await (options.getStats ?? getAnnouncementStats)(targetWindow);
  const copyResult = await (options.buildCopy ?? buildDailyPushCopy)(stats, context);
  console.log("[Push copy AI] selection", {
    source: copyResult.source,
    model: copyResult.model,
    promptVersion: copyResult.promptVersion,
    reason: copyResult.reason,
    usage: copyResult.usage,
  });

  if (dryRun) {
    console.log("DRY_RUN=true: FCM 호출과 Firestore 기록을 건너뜁니다.");
    return { dryRun: true, stats, context, copyResult };
  }

  console.log("\n2️⃣ FCM 알림 발송 중...");
  await (options.send ?? sendNotification)(stats, context, copyResult);

  console.log("\n3️⃣ 실행 기록 저장 중...");
  await (options.logRecord ?? logNotificationRecord)(stats, context, copyResult);

  console.log("\n✅ Job 완료!");
  return { dryRun: false, stats, context, copyResult };
}

export async function runDailyNotificationEntry(env: Record<string, string | undefined> = process.env) {
  if (env.DAILY_PUSH_SCHEDULER_MODE !== "cloud") {
    const dryRun = env.DRY_RUN === "true";
    const now = new Date();
    const scheduled = env.GITHUB_EVENT_NAME === "schedule";
    const recoveryDate = env.GITHUB_EVENT_NAME === "workflow_dispatch" && env.DAILY_PUSH_SLOT_DATE;
    if (!dryRun && (scheduled || recoveryDate)) {
      const { dedupeKey, koreaDate } = createDailyNotificationContext(now, createPreviousKoreaDayWindow(now));
      const slot = dailyPushSlotForDate(koreaDate);
      if (recoveryDate && (recoveryDate !== koreaDate || !slot || dailyPushWindow(slot, now.getTime()) !== "open")) {
        throw new Error("Manual recovery requires today's open weekday slot (08:00–08:30 KST)");
      }
      // A delayed cron event has no original date. Never apply it to a future slot.
      if (!slot || now.getTime() < slot.scheduledAt) {
        const status = slot ? "too-early" : "weekend";
        console.warn(`::warning title=Daily push skipped::${koreaDate} KST, ${status}. No slot consumed.`);
        return { status };
      }
      if (await hasConfirmedDelivery(dedupeKey)) {
        console.info("[daily-notification] Prior delivery confirmed", { slotDate: koreaDate });
        return { status: "already-processed" };
      }
      if (scheduled && now.getTime() > slot.scheduledAt + 5 * 60_000) {
        const delaySeconds = Math.floor((now.getTime() - slot.scheduledAt) / 1000);
        console.warn(`::warning title=Daily push started late::${koreaDate} KST, ${delaySeconds}s after 08:00. Legacy delivery is still enabled.`);
      }
      const natural = scheduled && env.GITHUB_ACTIONS === "true"
        && env.GITHUB_REPOSITORY === "syu-kr/campus.syu.kr" && env.GITHUB_REF === "refs/heads/main";
      return runDailyNotificationJob({
        now, dryRun,
        send: async (stats, context, copy) => {
          const ready = new Date();
          if (formatKoreaDate(ready) !== koreaDate) throw new Error("KST date changed before daily push");
          if (recoveryDate && dailyPushWindow(slot, ready.getTime()) !== "open") {
            throw new Error("Manual recovery slot closed before daily push");
          }
          return sendNotification(stats, context, copy, natural ? slot : undefined);
        },
      });
    }
    return runDailyNotificationJob({ dryRun, now });
  }
  if (env.GITHUB_EVENT_NAME === "schedule") {
    console.info("[daily-notification] Cloud Scheduler owns live delivery");
    return { status: "cloud-owned" };
  }
  if (env.DRY_RUN === "true" && !env.DAILY_PUSH_SLOT_DATE) return runDailyNotificationJob({ dryRun: true });

  const slot = dailyPushSlotForDate(env.DAILY_PUSH_SLOT_DATE ?? "");
  if (!slot) throw new Error("Cloud mode requires an explicit weekday KST slot date (YYYY-MM-DD)");
  if (env.DRY_RUN === "true") {
    const sources = await inspectDailyPushSources(slot, dailyPushDefaults);
    console.info("[daily-notification] Manual source check", { slotDate: slot.koreaDate, ready: Boolean(sources) });
    return { status: sources ? "shadow-ready" : "shadow-sources-unavailable" };
  }
  if (env.GITHUB_EVENT_NAME !== "workflow_dispatch" || env.GITHUB_ACTIONS !== "true"
    || env.GITHUB_REPOSITORY !== "syu-kr/campus.syu.kr" || env.GITHUB_REF !== "refs/heads/main") {
    throw new Error("Live cloud recovery requires a manual run on the production repository's main branch");
  }
  const window = dailyPushWindow(slot, dailyPushDefaults.now());
  if (window !== "open") throw new Error(`Daily push slot ${slot.koreaDate} is ${window}`);

  if (env.API_URL !== PRODUCTION_DAILY_PUSH_ORIGIN && env.API_URL !== `${PRODUCTION_DAILY_PUSH_ORIGIN}/`) {
    throw new Error("Live cloud recovery requires the production notification origin");
  }
  const send = createDailyPushSender(env.API_URL, env.PUSH_API_KEY);
  const db = await initializeScriptFirestore();
  const status = await runScheduledDailyPush(slot, {
    ...dailyPushDefaults, store: createDailyPushStore(db, slot, "github-actions-manual"), send,
  });
  console.info("[daily-notification] Manual recovery outcome", { status, slotDate: slot.koreaDate });
  if (status !== "sent" && status !== "already-processed" && status !== "no-recipients") {
    throw new Error(`Daily push slot ${slot.koreaDate}: ${status}`);
  }
  return { status };
}

async function main() {
  try {
    await runDailyNotificationEntry();
  } catch (error) {
    console.error("\n❌ Job 실패:", error);
    process.exitCode = 1;
  }
}

function createDailyNotificationContext(
  now: Date,
  targetWindow: KoreaDayWindow,
): DailyNotificationContext {
  const koreaDate = formatKoreaDate(now);
  return {
    koreaDate,
    targetDate: targetWindow.dateKey,
    dedupeKey: `daily-summary:${koreaDate}`,
  };
}

function createPreviousKoreaDayWindow(now: Date): KoreaDayWindow {
  const todayStart = startOfKoreaDate(getKoreaDateParts(now));
  const start = new Date(todayStart.getTime() - 86400000);

  return {
    dateKey: formatKoreaDate(start),
  };
}

function formatKoreaDate(date: Date): string {
  const { year, month, day } = getKoreaDateParts(date);
  return `${year}-${month}-${day}`;
}

function getKoreaDateParts(date: Date): {
  year: string;
  month: string;
  day: string;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("한국 날짜를 계산하지 못했습니다");
  }

  return { year, month, day };
}

function startOfKoreaDate({
  year,
  month,
  day,
}: {
  year: string;
  month: string;
  day: string;
}): Date {
  return new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(day)) - 9 * 60 * 60 * 1000,
  );
}

if (typeof require !== "undefined" && require.main === module) {
  void main();
}
