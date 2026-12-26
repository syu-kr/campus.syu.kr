import { getFirestore } from "@/lib/server/firestore";
import { createDailyPushSender, dailyPushDefaults, inspectDailyPushSources, PRODUCTION_DAILY_PUSH_ORIGIN, runScheduledDailyPush } from "@/lib/server/daily-push-scheduled";
import { dailyPushSlotFromScheduleTime, dailyPushWindow } from "@/lib/server/daily-push-slot";
import { createDailyPushStore } from "@/lib/server/daily-push-store";
import { verifySchedulerOidc } from "@/lib/server/scheduler-oidc";

export const runtime = "nodejs";
export const maxDuration = 180;

const PRODUCTION_AUDIENCE = `${PRODUCTION_DAILY_PUSH_ORIGIN}/api/internal/daily-notification`;

function reply(status: string, httpStatus = 200, slotDate?: string) {
  return Response.json({ status, ...(slotDate ? { slotDate } : {}) }, {
    status: httpStatus,
    headers: { "cache-control": "no-store" },
  });
}

export async function POST(request: Request) {
  const receivedAt = new Date().toISOString();
  const mode = process.env.DAILY_PUSH_SCHEDULER_MODE;
  if (mode !== "shadow" && mode !== "cloud") return reply("disabled", 404);
  if (mode === "cloud" && (process.env.VERCEL_ENV !== "production"
    || new URL(request.url).origin !== PRODUCTION_DAILY_PUSH_ORIGIN)) return reply("disabled", 404);

  const audience = process.env.DAILY_PUSH_SCHEDULER_AUDIENCE;
  const subject = process.env.DAILY_PUSH_SCHEDULER_SUBJECT;
  const job = process.env.DAILY_PUSH_SCHEDULER_JOB;
  if (!audience || !subject || !job || (mode === "cloud" && audience !== PRODUCTION_AUDIENCE)) {
    return reply("configuration-unavailable", 503);
  }
  if (!await verifySchedulerOidc(request, { audience, subject })) return reply("unauthorized", 401);
  if (request.headers.get("x-cloudscheduler-jobname") !== job) return reply("unexpected-job", 403);

  const scheduleTime = request.headers.get("x-cloudscheduler-scheduletime");
  const slot = dailyPushSlotFromScheduleTime(scheduleTime);
  if (!slot) return reply("invalid-schedule-time", 400);

  const initialWindow = dailyPushWindow(slot, dailyPushDefaults.now());
  let status: string = initialWindow;
  if (initialWindow === "open") {
    try {
      if (mode === "shadow") {
        status = await inspectDailyPushSources(slot, dailyPushDefaults) ? "shadow-ready" : "shadow-sources-unavailable";
      } else {
        const send = createDailyPushSender(PRODUCTION_DAILY_PUSH_ORIGIN, process.env.PUSH_API_KEY);
        status = await runScheduledDailyPush(slot, { ...dailyPushDefaults, store: createDailyPushStore(getFirestore(), slot), send });
      }
    } catch {
      status = "processing-unavailable";
    }
    if (mode === "shadow") {
      const completedWindow = dailyPushWindow(slot, dailyPushDefaults.now());
      if (completedWindow !== "open") status = completedWindow;
    }
  }
  if (mode === "shadow") {
    const source = process.env.DAILY_PUSH_SHADOW_SOURCE_SHA || process.env.VERCEL_GIT_COMMIT_SHA || "";
    const traceId = request.headers.get("x-cloud-trace-context")?.match(/^([a-f0-9]{32})(?:\/|$)/)?.[1];
    console.info(JSON.stringify({
      event: "isolated-notice-shadow", source: /^[a-f0-9]{40}$/.test(source) ? source : null,
      job, slotDate: slot.koreaDate, status, scheduleTime, receivedAt, traceId,
    }));
  } else {
    console.info("[daily-notification] scheduler outcome", { status, mode, slotDate: slot.koreaDate, targetDate: slot.targetDate });
  }
  const retryable = status === "sources-unavailable" || status === "shadow-sources-unavailable" || status === "processing-unavailable";
  return reply(status, retryable ? 503 : 200, slot.koreaDate);
}
