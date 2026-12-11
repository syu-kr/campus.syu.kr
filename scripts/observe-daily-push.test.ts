import { GoogleAuth } from "google-auth-library";
import { describe, expect, it, vi } from "vitest";
import { observeDailyPush, runDailyPushObservationCli } from "./observe-daily-push";

const options = {
  mode: "shadow" as const, date: "2026-12-04", project: "syu-shuttle-staging-261203",
  region: "asia-northeast3", job: "daily-stage-shadow", receiver: "syu-stage-daily-shadow",
  source: "0bb16ae633356507db36ca13f0e3525e298a2e37",
};
const slot = Date.parse("2026-12-03T23:00:00.000Z");
const fullJob = `projects/${options.project}/locations/${options.region}/jobs/${options.job}`;
const endpoint = "https://isolated-shadow.example.org/api/internal/daily-notification";
const iso = (offset: number) => new Date(slot + offset).toISOString();
const scheduler = { type: "cloud_scheduler_job", labels: { location: options.region, job_id: options.job } };
const relay = { type: "cloud_run_revision", labels: {
  location: options.region, service_name: options.receiver, revision_name: "syu-stage-daily-shadow-00001-q6r",
} };

function shadowLogs(delay = 0) {
  return {
    scheduler: [
      { resource: scheduler, insertId: "1", logName: "scheduler-log", timestamp: iso(3945 + delay),
        jsonPayload: { "@type": "google.cloud.scheduler.logging.AttemptStarted",
          scheduledTime: "2026-12-03T23:00:00.82266Z" } },
      { resource: scheduler, insertId: "2", logName: "scheduler-log", timestamp: iso(6067 + delay),
        jsonPayload: { "@type": "google.cloud.scheduler.logging.AttemptFinished",
          debugInfo: "Original HTTP response code number = 200. Unrelated payload" } },
    ],
    relay: [
      { resource: relay, timestamp: iso(902 + delay), httpRequest: {
        requestMethod: "POST", requestUrl: endpoint, status: 200,
      } },
      { resource: relay, timestamp: iso(4392 + delay), textPayload: JSON.stringify({
        event: "isolated-notice-shadow", source: options.source, job: options.job,
        slotDate: options.date, status: "shadow-ready", scheduleTime: "2026-12-03T15:00:00-08:00",
        receivedAt: iso(3213 + delay),
      }) },
    ],
  };
}

function readFor(logs = shadowLogs(), manualJob?: string) {
  const audit = manualJob ? [{ timestamp: iso(-3000), protoPayload: {
    serviceName: "cloudscheduler.googleapis.com", methodName: "google.cloud.scheduler.v1.CloudScheduler.RunJob",
    resourceName: manualJob,
  } }] : [];
  return {
    get: vi.fn(async (url: string): Promise<unknown> => url.startsWith("https://cloudscheduler.googleapis.com/") ? {
      state: "ENABLED", schedule: "0 8 * * 1-5", timeZone: "Asia/Seoul", name: fullJob,
      httpTarget: { httpMethod: "POST", uri: endpoint },
    } : undefined),
    listLogs: vi.fn(async ({ filter }: Record<string, unknown>): Promise<unknown> => ({
      entries: String(filter).includes('resource.type="cloud_scheduler_job"') ? logs.scheduler :
        String(filter).includes('resource.type="cloud_run_revision"') ? logs.relay : audit,
    })),
  };
}

describe("read-only daily push observation", () => {
  it("replays the December 4 natural shadow log timestamps", async () => {
    const read = readFor();
    const result = await observeDailyPush(options, read, () => slot + 10 * 60_000);
    expect(result).toMatchObject({
      attempts: 1, outcome: "observed", start: { state: "on-time", at: slot + 3945 },
      shadow: { state: "on-time", at: slot + 6067 },
    });
    expect(JSON.stringify(result)).not.toContain("Unrelated payload");
    expect(read.get).toHaveBeenCalledExactlyOnceWith(`https://cloudscheduler.googleapis.com/v1/${fullJob}`);
    expect(read.listLogs).toHaveBeenCalledTimes(3);
  });

  it.each([
    [6 * 60_000, "late", "on-time"],
    [11 * 60_000, "late", "late"],
  ])("reports actual event latency even if the original schedule header is unchanged", async (delay, start, shadow) => {
    const result = await observeDailyPush(options, readFor(shadowLogs(delay)), () => slot + 13 * 60_000);
    expect(result).toMatchObject({ start: { state: start }, shadow: { state: shadow }, outcome: "attention" });
  });

  it("keeps a pre-deadline empty query pending and signals lack of observation at each deadline", async () => {
    const empty = readFor({ scheduler: [], relay: [] });
    expect(await observeDailyPush(options, empty, () => slot + 299_999)).toMatchObject({
      start: { state: "pending" }, shadow: { state: "pending" }, outcome: "pending",
    });
    expect(await observeDailyPush(options, empty, () => slot + 5 * 60_000)).toMatchObject({
      start: { state: "not-observed" }, shadow: { state: "pending" }, outcome: "attention",
    });
    expect(await observeDailyPush(options, empty, () => slot + 10 * 60_000)).toMatchObject({
      start: { state: "not-observed" }, shadow: { state: "not-observed" }, outcome: "attention",
    });
  });

  it("continues after an empty paginated response and deduplicates a re-read event", async () => {
    const read = readFor();
    const logs = shadowLogs();
    read.listLogs.mockImplementation(async ({ filter, pageToken }) => {
      if (!String(filter).includes('resource.type="cloud_scheduler_job"')) {
        return { entries: String(filter).includes('resource.type="cloud_run_revision"') ? logs.relay : [] };
      }
      if (!pageToken) return { entries: [], nextPageToken: "empty-page" };
      return { entries: [...logs.scheduler, logs.scheduler[0]] };
    });
    expect(await observeDailyPush(options, read, () => slot + 11 * 60_000)).toMatchObject({
      attempts: 1, outcome: "observed",
    });
    expect(read.listLogs).toHaveBeenCalledWith(expect.objectContaining({ pageToken: "empty-page" }));
  });

  it("counts distinct retries and distinguishes an incomplete audit lookup from missing calls", async () => {
    const logs = shadowLogs();
    logs.scheduler.push({ ...logs.scheduler[0], timestamp: iso(3800), insertId: "retry" });
    expect(await observeDailyPush(options, readFor(logs), () => slot + 11 * 60_000)).toMatchObject({ attempts: 2 });
    const brokenAudit = readFor(logs);
    const trustedRead = brokenAudit.listLogs.getMockImplementation()!;
    brokenAudit.listLogs.mockImplementation(async input => String(input.filter).includes("protoPayload.serviceName")
      ? { nextPageToken: "unchanged" } : trustedRead(input));
    expect(await observeDailyPush(options, brokenAudit, () => slot + 11 * 60_000)).toMatchObject({
      start: { state: "observation-unavailable" }, shadow: { state: "observation-unavailable" }, outcome: "attention",
    });
  });

  it("excludes manual invocations of the measured job even when the audit path uses a project number", async () => {
    const correct = readFor(shadowLogs(), "projects/123456789/locations/asia-northeast3/jobs/daily-stage-shadow");
    expect(await observeDailyPush(options, correct, () => slot + 11 * 60_000)).toMatchObject({
      start: { state: "manual" }, shadow: { state: "manual" }, outcome: "attention",
    });
    const unrelated = readFor(shadowLogs(), fullJob + "-unrelated");
    expect(await observeDailyPush(options, unrelated, () => slot + 11 * 60_000)).toMatchObject({ outcome: "observed" });
  });

  it("requires the matching scheduler acknowledgement rather than an app log alone", async () => {
    const logs = shadowLogs();
    logs.scheduler[1].jsonPayload.debugInfo = "Original HTTP response code number = 503.";
    expect(await observeDailyPush(options, readFor(logs), () => slot + 11 * 60_000)).toMatchObject({
      start: { state: "on-time" }, shadow: { state: "not-observed" }, outcome: "attention",
    });
  });

  it("does not mix an earlier app outcome with a later retry acknowledgement", async () => {
    const first = shadowLogs();
    first.scheduler[1].jsonPayload.debugInfo = "Original HTTP response code number = 503.";
    const retry = shadowLogs(6_000);
    retry.scheduler[0].insertId = "retry-start";
    retry.scheduler[1].insertId = "retry-finish";
    first.scheduler.push(...retry.scheduler);
    const atDeadline = () => slot + 11 * 60_000;
    expect(await observeDailyPush(options, readFor(first), atDeadline)).toMatchObject({
      attempts: 2, shadow: { state: "not-observed" }, outcome: "attention",
    });
    expect(await observeDailyPush(options, readFor({ scheduler: first.scheduler, relay: retry.relay }), atDeadline)).toMatchObject({
      attempts: 2, shadow: { state: "on-time", at: slot + 12_067 }, outcome: "observed",
    });
  });

  it("uses the Firestore result after the cloud deadline even when a Scheduler attempt exists", async () => {
    const read = readFor();
    const config = read.get.getMockImplementation()!;
    read.get.mockImplementation(async url => url === `https://cloudscheduler.googleapis.com/v1/${fullJob}`
      ? { ...await config(url) as object, httpTarget: { httpMethod: "POST", uri: "https://campus.syu.kr/api/internal/daily-notification" } }
      : undefined);
    expect(await observeDailyPush({ ...options, mode: "cloud" }, read, () => slot + 30 * 60_000)).toMatchObject({
      start: { state: "on-time" }, terminal: { state: "missing" }, outcome: "attention",
    });
    expect(read.get.mock.calls.filter(([url]) => url.startsWith("https://firestore.googleapis.com/"))).toHaveLength(2);
  });

  it("does not query external sources for a future slot or an invalid Saturday date", async () => {
    const read = readFor();
    expect(await observeDailyPush(options, read, () => slot - 1)).toMatchObject({ outcome: "pending" });
    await expect(observeDailyPush({ ...options, date: "2026-12-05" }, read)).rejects.toThrow("Invalid daily push");
    expect(read.get).not.toHaveBeenCalled();
    expect(read.listLogs).not.toHaveBeenCalled();
  });
});

describe("scheduled daily push observer", () => {
  const args = ["--mode", "shadow", "--project", options.project, "--region", options.region,
    "--job", options.job, "--receiver", options.receiver, "--source", options.source];

  it.each(["shadow", "cloud"] as const)("requests an OAuth scope accepted by Scheduler in %s mode", async (mode) => {
    const getClient = vi.spyOn(GoogleAuth.prototype, "getClient").mockRejectedValue(new Error("No real credentials in this test"));
    try {
      await runDailyPushObservationCli(["--scheduled", "--mode", mode, ...args.slice(2)], undefined, () => slot + 10 * 60_000);
      expect(getClient).toHaveBeenCalledOnce();
      expect(getClient.mock.contexts[0]).toMatchObject({
        scopes: ["https://www.googleapis.com/auth/cloud-platform"],
      });
    } finally {
      getClient.mockRestore();
    }
  });

  it("uses the Korean date for both checkpoints and only reports an observation when evidence is available", async () => {
    const logs = shadowLogs();
    const read = vi.fn(() => readFor({ scheduler: logs.scheduler, relay: [] }));
    const first = await runDailyPushObservationCli([...args, "--scheduled"], read, () => slot + 5 * 60_000);
    expect(first).toMatchObject({ exitCode: 0, stderr: false, report: {
      date: options.date, event: "daily-push-observation", severity: "INFO",
      outcome: "pending", start: { state: "on-time" }, shadow: { state: "pending" },
    } });

    read.mockReturnValue(readFor(logs));
    const second = await runDailyPushObservationCli([...args, "--scheduled"], read, () => slot + 10 * 60_000);
    expect(second).toMatchObject({ exitCode: 0, report: {
      date: options.date, event: "daily-push-observation", severity: "INFO", outcome: "observed",
      start: { state: "on-time" }, shadow: { state: "on-time" },
    } });
  });

  it("alerts when evidence is missing and recognizes its event timestamp when logs arrive later", async () => {
    const read = vi.fn(() => readFor({ scheduler: [], relay: [] }));
    expect(await runDailyPushObservationCli([...args, "--scheduled"], read, () => slot + 10 * 60_000)).toMatchObject({
      exitCode: 2, stderr: false, report: { event: "daily-push-observation", severity: "ERROR", outcome: "attention",
        start: { state: "not-observed" }, shadow: { state: "not-observed" } },
    });
    read.mockReturnValue(readFor());
    expect(await runDailyPushObservationCli([...args, "--scheduled"], read, () => slot + 12 * 60_000)).toMatchObject({
      exitCode: 0, report: { outcome: "observed", shadow: { state: "on-time", at: slot + 6067 } },
    });
  });

  it("reports an absent terminal record at the 08:30 cloud checkpoint", async () => {
    const read = readFor();
    const shadowConfig = read.get.getMockImplementation()!;
    read.get.mockImplementation(async url => url === `https://cloudscheduler.googleapis.com/v1/${fullJob}`
      ? { ...await shadowConfig(url) as object,
        httpTarget: { httpMethod: "POST", uri: "https://campus.syu.kr/api/internal/daily-notification" } }
      : undefined);
    const cloudArgs = ["--scheduled", "--mode", "cloud", "--project", options.project, "--region", options.region,
      "--job", options.job];
    expect(await runDailyPushObservationCli(cloudArgs, () => read, () => slot + 30 * 60_000)).toMatchObject({
      exitCode: 2, report: { mode: "cloud", date: options.date, event: "daily-push-observation", severity: "ERROR",
        start: { state: "on-time" }, terminal: { state: "missing" }, outcome: "attention" },
    });
  });

  it.each([[5 * 60_000 - 1], [35 * 60_000 + 1], [(24 * 60 + 5) * 60_000]])(
    "fails closed without Google reads when scheduled mode is outside its weekday window (%i ms)",
    async (offset) => {
      const read = vi.fn(() => readFor());
      expect(await runDailyPushObservationCli([...args, "--scheduled"], read, () => slot + offset)).toEqual({
        exitCode: 2, stderr: false,
        report: { event: "daily-push-observation", severity: "ERROR", outcome: "observation-unavailable" },
      });
      expect(read).not.toHaveBeenCalled();
    },
  );

  it("retains plain output for an explicit replay date and rejects using a date in scheduled mode", async () => {
    const read = vi.fn(() => readFor());
    expect(await runDailyPushObservationCli([...args, "--date", options.date], read, () => slot - 1)).toEqual({
      exitCode: 0, stderr: false, report: { mode: "shadow", date: options.date, outcome: "pending" },
    });
    read.mockClear();
    expect(await runDailyPushObservationCli([...args, "--date", options.date, "--scheduled"], read, () => slot + 600_000))
      .toMatchObject({ exitCode: 2, report: { severity: "ERROR", outcome: "observation-unavailable" } });
    expect(read).not.toHaveBeenCalled();
  });
});
