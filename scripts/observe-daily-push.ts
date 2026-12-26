import { parseArgs } from "node:util";
import { GoogleAuth } from "google-auth-library";
import { dailyPushSlotForDate, dailyPushSlotFromScheduleTime, koreaDateKey } from "../lib/server/daily-push-slot";
import { readDailyPushTerminalObservation } from "./daily-push-terminal-observation";

const MINUTE = 60_000;
const LOGGING_URL = "https://logging.googleapis.com/v2/entries:list";
const MAX_LOG_PAGES = 12;
const LOG_CLOCK_SKEW_MS = 5_000;

type Options = {
  mode: "shadow" | "cloud";
  date: string;
  project: string;
  region: string;
  job: string;
  receiver?: string;
  source?: string;
};

type Read = {
  get(url: string): Promise<unknown>;
  listLogs(body: Record<string, unknown>): Promise<unknown>;
};

type State = "pending" | "on-time" | "late" | "not-observed" | "observation-unavailable" | "manual";
type LogEntry = {
  timestamp?: string;
  logName?: string;
  insertId?: string;
  trace?: string;
  resource?: { type?: string; labels?: Record<string, string> };
  jsonPayload?: unknown;
  textPayload?: string;
  protoPayload?: unknown;
  httpRequest?: { requestMethod?: string; requestUrl?: string; status?: number };
};

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function time(value: unknown) {
  return typeof value === "string" ? Date.parse(value) : Number.NaN;
}

function readOptions(args: string[], now: number): Options & { reviewWeekdays: boolean } {
  const { values } = parseArgs({ args, options: {
    mode: { type: "string" }, date: { type: "string" }, project: { type: "string" },
    region: { type: "string" }, job: { type: "string" }, receiver: { type: "string" }, source: { type: "string" },
    scheduled: { type: "boolean", default: false },
    "review-weekdays": { type: "boolean", default: false },
  } });
  const { mode, project, region, job, receiver, source, scheduled } = values;
  if (scheduled && values.date !== undefined) throw new Error("Choose a date or scheduled mode.");
  const date = scheduled ? koreaDateKey(new Date(now)) : values.date;
  if ((mode !== "shadow" && mode !== "cloud") || !date || !project || !region || !job) {
    throw new Error("Specify mode, weekday date or scheduled mode, project, region, and job.");
  }
  const reviewWeekdays = values["review-weekdays"];
  if (reviewWeekdays && (scheduled || mode !== "shadow")) {
    throw new Error("Weekday review requires a manual shadow run with an explicit end date.");
  }
  if (scheduled) {
    const slot = dailyPushSlotForDate(date);
    if (!slot || now < slot.scheduledAt + 5 * MINUTE || now > slot.deadline + 5 * MINUTE) {
      throw new Error("Scheduled observation must run from 08:05 to 08:35 Korea time on a weekday.");
    }
  }
  return { mode, date, project, region, job, receiver, source, reviewWeekdays };
}

async function readLogEntries(read: Read, project: string, filter: string) {
  const entries: LogEntry[] = [];
  const seen = new Set<string>();
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_LOG_PAGES; page++) {
    const raw = await read.listLogs({
      resourceNames: [`projects/${project}`], filter, orderBy: "timestamp desc", pageSize: 100,
      ...(pageToken ? { pageToken } : {}),
    });
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid log response.");
    const response = object(raw);
    if (response.entries !== undefined && !Array.isArray(response.entries)) throw new Error("Invalid log page.");
    for (const entry of (response.entries ?? []) as LogEntry[]) {
      const id = entry.logName && entry.insertId && `${entry.logName}/${entry.timestamp}/${entry.insertId}`;
      if (id && seen.has(id)) continue;
      if (id) seen.add(id);
      entries.push(entry);
    }
    if (response.nextPageToken === undefined || response.nextPageToken === "") return entries;
    if (typeof response.nextPageToken !== "string" || response.nextPageToken === pageToken) break;
    pageToken = response.nextPageToken;
  }
  throw new Error("Incomplete log pagination.");
}

function milestone(eventAt: number | undefined, deadline: number, observedAt: number): { state: State; at?: number } {
  if (eventAt !== undefined) return { state: eventAt <= deadline ? "on-time" : "late", at: eventAt };
  return { state: observedAt < deadline ? "pending" : "not-observed" };
}

function appPayload(entry: LogEntry) {
  if (entry.jsonPayload) return object(entry.jsonPayload);
  try {
    return object(JSON.parse(entry.textPayload ?? ""));
  } catch {
    return {};
  }
}

function isSchedulerSuccess(entry: LogEntry) {
  const message = object(entry.jsonPayload);
  const debugStatus = typeof message.debugInfo === "string"
    ? message.debugInfo.match(/HTTP response code number\s*=\s*(\d{3})/i)?.[1] : undefined;
  const http = entry.httpRequest?.status ?? (debugStatus ? Number(debugStatus) : undefined);
  return (!message.status || message.status === "OK") && (http === 200 || (http === undefined && message.status === "OK"));
}

export async function observeDailyPush(options: Options, read: Read, now = Date.now) {
  const { mode, date, project, region, job, receiver, source } = options;
  const slot = dailyPushSlotForDate(date);
  if (!slot || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)
    || !/^[a-z][a-z0-9-]{1,30}[0-9]$/.test(region) || !/^[A-Za-z0-9_-]{1,120}$/.test(job)
    || (mode === "shadow" && (!receiver || !/^[a-z][a-z0-9-]{0,61}[a-z0-9]$/.test(receiver)
      || !source || !/^[a-f0-9]{40}$/.test(source)))) {
    throw new Error("Invalid daily push observation configuration.");
  }

  const startAt = now();
  if (startAt < slot.scheduledAt) return { date, mode, outcome: "pending" };
  const fullJob = `projects/${project}/locations/${region}/jobs/${job}`;
  const jobSuffix = `/locations/${region}/jobs/${job}`;
  const jobConfig = object(await read.get(`https://cloudscheduler.googleapis.com/v1/${fullJob}`));
  const target = object(jobConfig.httpTarget);
  if (jobConfig.name !== fullJob || jobConfig.state !== "ENABLED" || jobConfig.schedule !== "0 8 * * 1-5"
    || jobConfig.timeZone !== "Asia/Seoul" || target.httpMethod !== "POST" || typeof target.uri !== "string"
    || new URL(target.uri).protocol !== "https:"
    || (mode === "cloud" && target.uri !== "https://campus.syu.kr/api/internal/daily-notification")) {
    throw new Error("Scheduled push job configuration differs from the observation scope.");
  }

  const from = new Date(slot.scheduledAt - 5 * MINUTE).toISOString();
  const upper = Math.min(startAt, slot.deadline + 5 * MINUTE);
  const until = new Date(upper).toISOString();
  const window = `timestamp >= "${from}" AND timestamp <= "${until}"`;
  const query = (predicate: string) => readLogEntries(read, project, `${window} AND (${predicate})`);
  const [schedulerQuery, auditQuery, relayQuery, terminalQuery] = await Promise.allSettled([
    query(`resource.type="cloud_scheduler_job" AND resource.labels.location="${region}" AND resource.labels.job_id="${job}"`),
    query('protoPayload.serviceName="cloudscheduler.googleapis.com" AND protoPayload.methodName=~"^google[.]cloud[.]scheduler[.](v1|v1alpha1|v1beta1)[.]CloudScheduler[.]RunJob$"'),
    mode === "shadow"
      ? query(`resource.type="cloud_run_revision" AND resource.labels.location="${region}" AND resource.labels.service_name="${receiver}"`)
      : undefined,
    mode === "cloud" && startAt >= slot.deadline ? readDailyPushTerminalObservation(project, slot, read.get) : undefined,
  ]);

  const current = now();
  const slotMatch = (value: unknown) => typeof value === "string"
    && dailyPushSlotFromScheduleTime(value)?.koreaDate === date;
  const inWindow = (value: unknown) => time(value) >= slot.scheduledAt && time(value) <= upper;
  const scheduler = schedulerQuery.status === "fulfilled" ? schedulerQuery.value : undefined;
  const audit = auditQuery.status === "fulfilled" ? auditQuery.value : undefined;
  const manual = audit?.some(entry => {
    const data = object(entry.protoPayload);
    if (!(time(entry.timestamp) >= time(from) && time(entry.timestamp) <= upper) || data.serviceName !== "cloudscheduler.googleapis.com"
      || !/^google\.cloud\.scheduler\.(?:v1|v1alpha1|v1beta1)\.CloudScheduler\.RunJob$/.test(String(data.methodName))) return false;
    if (typeof object(data.status).code === "number" && object(data.status).code !== 0) return false;
    const targets = [data.resourceName, object(data.request).name].filter(
      (candidate): candidate is string => typeof candidate === "string" && /\/jobs\/[^/]+$/.test(candidate),
    );
    return !targets.length || targets.some(name => name.endsWith(jobSuffix));
  });
  const attempts = scheduler?.filter(entry => entry.resource?.type === "cloud_scheduler_job"
    && entry.resource.labels?.job_id === job && entry.resource.labels.location === region
    && inWindow(entry.timestamp));
  const starts = attempts?.filter(entry => String(object(entry.jsonPayload)["@type"]).endsWith(".AttemptStarted")
    && slotMatch(object(entry.jsonPayload).scheduledTime)).map(entry => time(entry.timestamp)).sort((a, b) => a - b);
  const startedAt = starts?.[0];
  const unavailable = { state: "observation-unavailable" } as const;
  const start = !scheduler || !audit ? unavailable : manual ? { state: "manual" as const } :
    milestone(startedAt, slot.scheduledAt + 5 * MINUTE, current);
  const finishes = attempts?.filter(entry => {
    const message = object(entry.jsonPayload);
    return String(message["@type"]).endsWith(".AttemptFinished")
      && (message.scheduledTime === undefined || slotMatch(message.scheduledTime));
  }).map(entry => ({ at: time(entry.timestamp), ok: isSchedulerSuccess(entry) })) ?? [];
  const deliveries = starts?.map((started, index) => {
    const nextStart = starts[index + 1] ?? Number.POSITIVE_INFINITY;
    const between = finishes.filter(finish => finish.at >= started && finish.at < nextStart);
    return between.length === 1 ? between[0] : undefined;
  }) ?? [];

  let shadow;
  if (mode === "shadow") {
    const relay = relayQuery.status === "fulfilled" ? relayQuery.value?.filter(entry =>
      entry.resource?.type === "cloud_run_revision" && entry.resource.labels?.service_name === receiver
      && entry.resource.labels?.location === region && inWindow(entry.timestamp)) : undefined;
    const ready = relay?.flatMap(entry => {
      const app = appPayload(entry);
      if (app.event !== "isolated-notice-shadow" || app.source !== source || app.job !== job || app.slotDate !== date
        || app.status !== "shadow-ready" || !slotMatch(app.scheduleTime) || !inWindow(app.receivedAt)
        || time(entry.timestamp) < time(app.receivedAt)) return [];
      const revision = entry.resource?.labels?.revision_name;
      if (!revision || !starts) return [];
      const receivedAt = time(app.receivedAt);
      const writtenAt = time(entry.timestamp);
      const relatedFinishes = deliveries.flatMap((finish, index) => {
        const previousFinish = deliveries[index - 1];
        if (!finish?.ok || (index > 0 && !previousFinish)) return [];
        const withinAttempt = (at: number) => at >= starts[index] - LOG_CLOCK_SKEW_MS
          && (!previousFinish || at > previousFinish.at) && at <= finish.at;
        if (!withinAttempt(receivedAt) || writtenAt > finish.at + LOG_CLOCK_SKEW_MS) return [];
        // A prior request on the same revision must not validate a retry.
        const matching = relay.filter(request => request.resource?.labels?.revision_name === revision
          && request.httpRequest?.requestMethod === "POST" && request.httpRequest.requestUrl === target.uri
          && withinAttempt(time(request.timestamp)) && time(request.timestamp) <= receivedAt + LOG_CLOCK_SKEW_MS
          && (!entry.trace || entry.trace === request.trace)
          && (!app.traceId || request.trace === `projects/${project}/traces/${app.traceId}`));
        return matching.length === 1 && matching[0].httpRequest?.status === 200 ? [finish.at] : [];
      });
      return relatedFinishes.length === 1 ? [Math.max(writtenAt, relatedFinishes[0])] : [];
    });
    shadow = !scheduler || !audit || !relay ? unavailable : manual ? { state: "manual" as const } :
      milestone(ready?.length && startedAt !== undefined ? Math.min(...ready) : undefined, slot.scheduledAt + 10 * MINUTE, current);
  }

  const terminal = mode === "cloud" ? (terminalQuery.status === "fulfilled"
    ? terminalQuery.value ?? { state: "pending" as const } : unavailable) : undefined;
  // A manual recovery can complete the same slot even if every scheduled invocation failed.
  let automatic;
  if (mode === "cloud" && startAt >= slot.deadline) {
    const actor = terminalQuery.status === "fulfilled" ? terminalQuery.value?.executedBy : undefined;
    if (!scheduler || !audit || terminalQuery.status !== "fulfilled") automatic = unavailable;
    else if (manual || actor === "github-actions-manual") automatic = { state: "manual" as const };
    else {
      const acknowledged = actor === "cloud-scheduler" ? deliveries.find(finish => finish?.ok)?.at : undefined;
      automatic = milestone(acknowledged, slot.deadline - 1, current);
    }
  }
  const checks = [start, shadow, terminal, automatic].filter(result => result !== undefined);
  const outcome = checks.some(result => !["pending", "on-time"].includes(result.state)) ? "attention" :
    checks.some(result => result.state === "pending") ? "pending" : "observed";
  return { date, mode, attempts: starts?.length, start, shadow, terminal, automatic, outcome };
}

async function reviewShadowWeekdays(options: Options, read: Read, now: () => number) {
  const end = dailyPushSlotForDate(options.date);
  if (!end || now() < end.deadline) throw new Error("The last weekday slot must have ended.");

  // Exactly ten weekday slots in two Korea-time weeks. Finish each day's reads before starting the next.
  const slots = [];
  for (let offset = 13; offset >= 0; offset--) {
    const date = koreaDateKey(new Date(end.scheduledAt - offset * 86_400_000));
    if (!dailyPushSlotForDate(date)) continue;
    try {
      slots.push(await observeDailyPush({ ...options, date }, read, now));
    } catch {
      slots.push({ date, mode: options.mode, outcome: "observation-unavailable" });
    }
  }
  const observedWeekdays = slots.filter(slot => slot.outcome === "observed").length;
  return {
    mode: options.mode, startDate: slots[0].date, endDate: end.koreaDate, observedWeekdays, slots,
    outcome: observedWeekdays === 10 && slots.length === 10 ? "observed" : "attention",
  };
}

export async function runDailyPushObservationCli(
  args: string[],
  reader: (mode: Options["mode"]) => Read = googleRead,
  now = Date.now,
) {
  const scheduled = args.includes("--scheduled");
  let report: Awaited<ReturnType<typeof observeDailyPush | typeof reviewShadowWeekdays>> | { outcome: "observation-unavailable" };
  try {
    const { reviewWeekdays, ...options } = readOptions(args, now());
    const observe = reviewWeekdays ? reviewShadowWeekdays : observeDailyPush;
    report = await observe(options, reader(options.mode), now);
  } catch {
    report = { outcome: "observation-unavailable" };
  }
  const failure = report.outcome === "attention" || report.outcome === "observation-unavailable";
  return {
    report: scheduled ? { ...report, event: "daily-push-observation", severity: failure ? "ERROR" : "INFO" } : report,
    exitCode: failure ? 2 : 0,
    stderr: !scheduled && report.outcome === "observation-unavailable",
  };
}

function googleRead(): Read {
  const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
  let client: ReturnType<GoogleAuth["getClient"]> | undefined;
  const getClient = () => client ??= auth.getClient();
  return {
    async get(url) {
      const response = await (await getClient()).request({
        url, method: "GET", timeout: 10_000, maxRedirects: 0, retry: false,
        validateStatus: status => status === 200 || status === 404,
      });
      return response.status === 404 ? undefined : response.data;
    },
    async listLogs(body) {
      return (await (await getClient()).request({
        url: LOGGING_URL, method: "POST", data: body, timeout: 10_000, maxRedirects: 0, retry: false,
      })).data;
    },
  };
}

if (typeof require !== "undefined" && require.main === module) {
  void runDailyPushObservationCli(process.argv.slice(2)).then(({ report, exitCode, stderr }) => {
    const write = stderr ? console.error : console.log;
    write(JSON.stringify(report));
    process.exitCode = exitCode;
  });
}
