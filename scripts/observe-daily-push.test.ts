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
    const mismatched = { scheduler: first.scheduler, relay: [first.relay[0], retry.relay[1]] };
    expect(await observeDailyPush(options, readFor(mismatched), atDeadline)).toMatchObject({
      attempts: 2, shadow: { state: "not-observed" }, outcome: "attention",
    });
  });

  it("requires an unambiguous HTTP response and a matching trace when supplied", async () => {
    const logs = shadowLogs();
    const observe = () => observeDailyPush(options, readFor(logs), () => slot + 11 * 60_000);
    logs.relay.push({ ...logs.relay[0], timestamp: iso(950) });
    expect(await observe()).toMatchObject({ outcome: "attention" });
    const traceId = "a".repeat(32);
    const app = JSON.parse(logs.relay[1].textPayload!);
    logs.relay[1].textPayload = JSON.stringify({ ...app, traceId });
    expect(await observe()).toMatchObject({ outcome: "attention" });
    Object.assign(logs.relay[0], { trace: `projects/${options.project}/traces/${traceId}` });
    expect(await observe()).toMatchObject({ outcome: "observed" });
  });

  it.each([
    ["cloud-scheduler", 200, "on-time", "observed"],
    ["cloud-scheduler", 503, "not-observed", "attention"],
    ["github-actions-manual", 503, "manual", "attention"],
    ["github-actions-manual", 200, "manual", "attention"],
    [undefined, 200, "not-observed", "attention"],
  ])("separates completed delivery by %s from a Scheduler %i", async (executedBy, response, automatic, outcome) => {
    const logs = shadowLogs();
    logs.scheduler[1].jsonPayload.debugInfo = `Original HTTP response code number = ${response}.`;
    const read = readFor(logs);
    read.get.mockImplementation(async url => {
      if (url.startsWith("https://cloudscheduler.googleapis.com/")) return {
        state: "ENABLED", schedule: "0 8 * * 1-5", timeZone: "Asia/Seoul", name: fullJob,
        httpTarget: { httpMethod: "POST", uri: "https://campus.syu.kr/api/internal/daily-notification" },
      };
      return {
        name: new URL(url).pathname.slice("/v1/".length), updateTime: iso(5000),
        fields: {
          type: { stringValue: "daily-summary" }, status: { stringValue: "sent" },
          dedupeKey: { stringValue: `daily-summary:${options.date}` }, koreaDate: { stringValue: options.date },
          targetDate: { stringValue: "2026-12-03" }, scheduledAt: { timestampValue: iso(0) },
          updatedAt: { timestampValue: iso(5000) }, executedBy: { stringValue: executedBy },
        },
      };
    });
    expect(await observeDailyPush({ ...options, mode: "cloud" }, read, () => slot + 30 * 60_000)).toMatchObject({
      terminal: { state: "on-time", status: "sent" }, automatic: { state: automatic }, outcome,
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

  it.each(["observed", "late", "missing", "manual", "unavailable"])(
    "reviews exactly ten completed weekdays and fails closed on an %s slot",
    async scenario => {
      const dates = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27",
        "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
      const read = readFor();
      const config = read.get.getMockImplementation()!;
      let current = -1;
      let logReads = 0;
      read.get.mockImplementation(async url => {
        if (current >= 0 && logReads !== 3) throw new Error("Overlapping day queries");
        current++;
        logReads = 0;
        return config(url);
      });
      read.listLogs.mockImplementation(async input => {
        const date = dates[current];
        const previous = new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 10);
        const selected = current === 4 ? scenario : "observed";
        const day = readFor(shadowLogs(selected === "late" ? 6 * 60_000 : 0), selected === "manual" ? fullJob : undefined);
        const response = await day.listLogs(input);
        logReads++;
        if (selected === "unavailable") throw new Error("test log outage");
        if (selected === "missing") return { entries: [] };
        return JSON.parse(JSON.stringify(response).replaceAll("2026-12-03", previous).replaceAll("2026-12-04", date));
      });
      const result = await runDailyPushObservationCli(
        [...args, "--review-weekdays", "--date", options.date], () => read, () => slot + 30 * 60_000,
      );
      const passed = scenario === "observed";
      expect(result).toMatchObject({
        exitCode: passed ? 0 : 2,
        report: {
          mode: "shadow", startDate: dates[0], endDate: dates[9], observedWeekdays: passed ? 10 : 9,
          outcome: passed ? "observed" : "attention", slots: dates.map(date => expect.objectContaining({ date })),
        },
      });
      expect(read.get).toHaveBeenCalledTimes(10);
      expect(read.listLogs).toHaveBeenCalledTimes(30);
    },
  );

  it.each([
    [...args, "--scheduled"],
    [...args, "--date", "2026-12-05"],
    [...args, "--date", options.date],
    [...args, "--date", "2026-12-07"],
    ["--mode", "cloud", ...args.slice(2), "--date", "2026-12-03"],
  ])("rejects invalid or incomplete shadow review before external requests (%s)", async (...input) => {
    const read = readFor();
    const result = await runDailyPushObservationCli([...input, "--review-weekdays"], () => read, () => slot + 30 * 60_000 - 1);
    expect(result).toMatchObject({ exitCode: 2, report: { outcome: "observation-unavailable" } });
    expect(read.get).not.toHaveBeenCalled();
    expect(read.listLogs).not.toHaveBeenCalled();
  });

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
