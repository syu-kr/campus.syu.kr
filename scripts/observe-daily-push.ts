import { parseArgs } from "node:util";
import { GoogleAuth } from "google-auth-library";
import { dailyPushSlotForDate, dailyPushSlotFromScheduleTime } from "../lib/server/daily-push-slot";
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

function readOptions(args: string[]): Options {
  const { values } = parseArgs({ args, options: {
    mode: { type: "string" }, date: { type: "string" }, project: { type: "string" },
    region: { type: "string" }, job: { type: "string" }, receiver: { type: "string" }, source: { type: "string" },
  } });
  const { mode, date, project, region, job, receiver, source } = values;
  if ((mode !== "shadow" && mode !== "cloud") || !date || !project || !region || !job) {
    throw new Error("Specify mode, weekday date, project, region, and job.");
  }
  return { mode, date, project, region, job, receiver, source };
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

  let shadow;
  if (mode === "shadow") {
    const relay = relayQuery.status === "fulfilled" ? relayQuery.value?.filter(entry =>
      entry.resource?.type === "cloud_run_revision" && entry.resource.labels?.service_name === receiver
      && entry.resource.labels?.location === region && inWindow(entry.timestamp)) : undefined;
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
    const ready = relay?.flatMap(entry => {
      const app = appPayload(entry);
      if (app.event !== "isolated-notice-shadow" || app.source !== source || app.job !== job || app.slotDate !== date
        || app.status !== "shadow-ready" || !slotMatch(app.scheduleTime) || !inWindow(app.receivedAt)
        || time(entry.timestamp) < time(app.receivedAt)) return [];
      const revision = entry.resource?.labels?.revision_name;
      const matched = revision && relay.some(request => request.resource?.labels?.revision_name === revision
        && request.httpRequest?.requestMethod === "POST" && request.httpRequest.requestUrl === target.uri
        && request.httpRequest?.status === 200 && (!entry.trace || !request.trace || entry.trace === request.trace)
        && Math.abs(time(request.timestamp) - time(app.receivedAt)) <= 55_000);
      if (!matched || !starts) return [];
      const receivedAt = time(app.receivedAt);
      const writtenAt = time(entry.timestamp);
      const relatedFinishes = deliveries.flatMap((finish, index) => {
        const previousFinish = deliveries[index - 1];
        if (!finish?.ok || (index > 0 && !previousFinish)) return [];
        const earliest = Math.max(starts[index] - LOG_CLOCK_SKEW_MS, previousFinish?.at ?? slot.scheduledAt);
        return receivedAt >= earliest && receivedAt <= finish.at && writtenAt <= finish.at + LOG_CLOCK_SKEW_MS
          ? [finish.at] : [];
      });
      return relatedFinishes.length === 1 ? [Math.max(writtenAt, relatedFinishes[0])] : [];
    });
    shadow = !scheduler || !audit || !relay ? unavailable : manual ? { state: "manual" as const } :
      milestone(ready?.length && startedAt !== undefined ? Math.min(...ready) : undefined, slot.scheduledAt + 10 * MINUTE, current);
  }

  const terminal = mode === "cloud" ? (terminalQuery.status === "fulfilled"
    ? terminalQuery.value ?? { state: "pending" as const } : unavailable) : undefined;
  const checks = [start, shadow, terminal].filter(result => result !== undefined);
  const outcome = checks.some(result => !["pending", "on-time"].includes(result.state)) ? "attention" :
    checks.some(result => result.state === "pending") ? "pending" : "observed";
  return { date, mode, attempts: starts?.length, start, shadow, terminal, outcome };
}

async function main() {
  const options = readOptions(process.argv.slice(2));
  const auth = new GoogleAuth({ scopes: [
    "https://www.googleapis.com/auth/cloud-platform.read-only",
    ...(options.mode === "cloud" ? ["https://www.googleapis.com/auth/datastore"] : []),
  ] });
  let client: ReturnType<GoogleAuth["getClient"]> | undefined;
  const getClient = () => client ??= auth.getClient();
  const read: Read = {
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
  const result = await observeDailyPush(options, read);
  console.log(JSON.stringify(result));
  if (result.outcome === "attention") process.exitCode = 2;
}

if (typeof require !== "undefined" && require.main === module) {
  main().catch(() => {
    console.error(JSON.stringify({ outcome: "observation-unavailable" }));
    process.exitCode = 2;
  });
}
