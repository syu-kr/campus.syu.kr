// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CRAWL_DATA_MAX_BYTES, type DailyCrawlDataFile } from "../lib/crawl-data-contract";
import { hasIncompleteCrawlOutput, runCrawler, runDailyCrawl } from "./run-daily-crawl";

const ATTEMPT = "2026-10-04T03:00:00.000Z";
const PREVIOUS = "2026-10-03T03:00:00.000Z";
const NOTICE_FILES: DailyCrawlDataFile[] = [
  "announcements-academic.json",
  "announcements-scholarship.json",
  "announcements-campus-life.json",
  "announcements-events.json",
  "announcements-departments.json",
  "announcements-sw.json",
  "announcements-uisp.json",
];
let directory: string;
let healthPath: string;
let original: Buffer;
const originalUisp = Buffer.from(`${JSON.stringify([{
  id: "uisp-1", title: "이전 검증본", date: "2026.10.04", author: "대학혁신지원사업단",
  category: "uisp", content: "", isImportant: false, isPinned: false,
}], null, 2)}\r\n`);

function notice(title: string) {
  return [{
    id: "academic-1", title, date: "2026.10.04", author: "교무처",
    category: "academic", url: "https://www.syu.ac.kr/notice/1",
    isImportant: false, isPinned: false,
  }];
}

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "syu-daily-crawl-"));
  healthPath = path.join(directory, "health.json");
  original = Buffer.from(`${JSON.stringify(notice("이전 검증본"), null, 2)}\r\n`);
  await Promise.all(NOTICE_FILES.map((fileName) => writeFile(path.join(directory, fileName),
    fileName === "announcements-uisp.json" ? originalUisp : original)));
  await writeFile(path.join(directory, "cafeteria-menu.json"), JSON.stringify({
    id: "cafeteria", name: "식당", weekStart: "2026-10-05", lastUpdated: PREVIOUS, menus: [],
  }));
  await writeFile(path.join(directory, "announcement-ai-metadata.json"), JSON.stringify({
    version: 1, generatedAt: PREVIOUS, items: {},
  }));
  await writeFile(path.join(directory, "public-holidays.json"), JSON.stringify({
    schemaVersion: 1, sourceUrl: "https://www.data.go.kr/data/15012690/openapi.do",
    lastSuccessAt: PREVIOUS, years: [2026, 2027], holidays: [{ date: "2026-10-09", names: ["한글날"] }],
  }));
  await writeFile(healthPath, JSON.stringify({ files: {
    "announcements-academic.json": {
      status: "fresh", lastAttemptAt: PREVIOUS, lastSuccessAt: PREVIOUS,
    },
  } }));
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(async () => {
  expect(path.dirname(directory)).toBe(path.resolve(tmpdir()));
  expect(path.basename(directory)).toMatch(/^syu-daily-crawl-/);
  await rm(directory, { recursive: true, force: true });
});

const options = () => ({ dataDir: directory, healthPath, holidaysEnabled: true, uispEnabled: true, now: () => new Date(ATTEMPT) });

describe("crawler process diagnostics", () => {
  it.each([
    ["announcements-departments.json", 1500],
    ["announcement-ai-metadata.json", 300],
  ] as const)("runs %s with its source budget and observes child warnings before exit", async (fileName, limitSeconds) => {
    const fixturePath = path.join(directory, "crawler-fixture.cjs");
    await writeFile(fixturePath, "process.stdout.write('[warn] fixture warning\\n'); process.exitCode = 1;");
    const output = vi.spyOn(process.stdout, "write").mockReturnValue(true);
    const result = await runCrawler({
      fileName, command: "node", script: path.relative(path.resolve("scripts"), fixturePath),
    });

    expect(result).toEqual({ exitCode: 1, incomplete: true });
    expect(output).toHaveBeenCalledWith("[warn] fixture warning\n");
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining(`starting (limit=${limitSeconds}s)`));
    expect(console.log).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`closed after \\d+\\.\\ds \\(exit=1, signal=none, limit=${limitSeconds}s\\)`)));
  });

  it("reports child signal termination and preserves its failed baseline", async () => {
    const fixturePath = path.join(directory, "crawler-signal.cjs");
    await writeFile(fixturePath, "process.kill(process.pid, 'SIGTERM');");
    const health = await runDailyCrawl({ ...options(), run: async (source) => {
      if (source.fileName !== "announcements-academic.json") return { exitCode: 0 };
      return runCrawler({ ...source, command: "node", script: path.relative(path.resolve("scripts"), fixturePath) });
    } });

    expect(await readFile(path.join(directory, "announcements-academic.json"))).toEqual(original);
    expect(health["announcements-academic.json"]).toEqual({
      status: "stale", lastAttemptAt: ATTEMPT, lastSuccessAt: PREVIOUS, errorCode: "CRAWLER_FAILED",
    });
    expect(health["announcements-sw.json"]?.status).toBe("fresh");
    const signal = process.platform === "win32" ? "none" : "SIGTERM";
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining(`signal=${signal}`));
    expect(console.warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("::warning::announcements-academic.json: CRAWLER_FAILED"));
  });
});

describe("notice freshness outputs for GitHub Actions", () => {
  const departments = "announcements-departments.json";
  const uisp = "announcements-uisp.json";
  const previous = { status: "fresh", lastAttemptAt: PREVIOUS, lastSuccessAt: PREVIOUS };

  it("reports both failed attempts while restoring bytes and preserving independent updates", async () => {
    const githubOutputPath = path.join(directory, "github-output");
    const update = JSON.stringify(notice("신규 공지"));
    await writeFile(healthPath, JSON.stringify({ files: { [departments]: previous, [uisp]: previous } }));
    const health = await runDailyCrawl({ ...options(), githubOutputPath, run: async ({ fileName }) => {
      if (fileName === departments || fileName === uisp) {
        await writeFile(path.join(directory, fileName), "partial write");
        return fileName === departments ? { exitCode: 0, incomplete: true } : { exitCode: 1 };
      }
      if (fileName === "announcements-sw.json") await writeFile(path.join(directory, fileName), update);
      return { exitCode: 0 };
    } });

    expect(await readFile(path.join(directory, departments))).toEqual(original);
    expect(await readFile(path.join(directory, uisp))).toEqual(originalUisp);
    expect(await readFile(path.join(directory, "announcements-sw.json"), "utf8")).toBe(update);
    for (const file of [departments, uisp] as const) {
      expect(health[file]).toMatchObject({ status: "stale", lastAttemptAt: ATTEMPT, lastSuccessAt: PREVIOUS });
    }
    expect(await readFile(githubOutputPath, "utf8")).toBe(
      "department_status=stale\ndepartment_error=INCOMPLETE_SOURCE\nuisp_status=stale\nuisp_error=CRAWLER_FAILED\n",
    );
  });

  it.each([true, false])("reports successful validation of unchanged notices with UISP enabled=%s", async (uispEnabled) => {
    const githubOutputPath = path.join(directory, "github-output");
    await writeFile(healthPath, JSON.stringify({ files: { [uisp]: previous } }));
    const health = await runDailyCrawl({ ...options(), uispEnabled, githubOutputPath, run: async () => ({ exitCode: 0 }) });
    expect(health[departments]?.lastSuccessAt).toBe(ATTEMPT);
    expect(health[uisp]?.lastSuccessAt).toBe(uispEnabled ? ATTEMPT : PREVIOUS);
    expect(await readFile(githubOutputPath, "utf8")).toBe(
      "department_status=fresh\ndepartment_error=\n" + (uispEnabled ? "uisp_status=fresh\nuisp_error=\n" : ""),
    );
  });

  it.each(["cafeteria", "holidays", "ai"] as const)("does not publish cached notice results for %s", async (mode) => {
    const githubOutputPath = path.join(directory, "github-output");
    await writeFile(healthPath, JSON.stringify({ files: { [departments]: previous, [uisp]: previous } }));
    await runDailyCrawl({ ...options(), mode, githubOutputPath, run: async () => ({ exitCode: 0 }) });
    await expect(readFile(githubOutputPath)).rejects.toMatchObject({ code: "ENOENT" });
  });
});

describe("independent daily crawler publication", () => {
  it("skips UISP before activation and keeps its bundled baseline", async () => {
    const visited: DailyCrawlDataFile[] = [];
    const health = await runDailyCrawl({ ...options(), uispEnabled: false, run: async ({ fileName }) => {
      visited.push(fileName);
      return { exitCode: 0 };
    } });

    expect(visited).not.toContain("announcements-uisp.json");
    expect(health["announcements-uisp.json"]).toBeUndefined();
    expect(health["announcements-sw.json"]?.status).toBe("fresh");
    expect(await readFile(path.join(directory, "announcements-uisp.json"))).toEqual(originalUisp);
  });

  it("restores exact failed bytes while keeping another source's successful update", async () => {
    const visited: DailyCrawlDataFile[] = [];
    const health = await runDailyCrawl({ ...options(), run: async ({ fileName }) => {
      visited.push(fileName);
      if (fileName === "announcements-academic.json") {
        await writeFile(path.join(directory, fileName), "partial write");
        return { exitCode: 1 };
      }
      if (fileName === "announcements-sw.json") {
        await writeFile(path.join(directory, fileName), JSON.stringify(notice("신규 공지")));
      }
      return { exitCode: 0 };
    } });

    expect(visited).toHaveLength(9);
    expect(visited).toContain("announcements-uisp.json");
    expect(visited).toContain("public-holidays.json");
    expect(await readFile(path.join(directory, "announcements-academic.json"))).toEqual(original);
    expect(JSON.parse(await readFile(path.join(directory, "announcements-sw.json"), "utf8"))[0].title).toBe("신규 공지");
    expect(health["announcements-academic.json"]).toEqual({
      status: "stale", lastAttemptAt: ATTEMPT, lastSuccessAt: PREVIOUS, errorCode: "CRAWLER_FAILED",
    });
    expect(health["announcements-sw.json"]).toEqual({
      status: "fresh", lastAttemptAt: ATTEMPT, lastSuccessAt: ATTEMPT,
    });
    expect(JSON.parse(await readFile(healthPath, "utf8")).files).toEqual(health);
  });

  it.each([
    ["invalid JSON", "{"],
    ["invalid schema", JSON.stringify([{ title: "missing required fields" }])],
    ["oversized JSON", " ".repeat(CRAWL_DATA_MAX_BYTES["announcements-academic.json"] + 1)],
  ])("rejects a zero-exit %s update and restores its validated baseline", async (_name, payload) => {
    const health = await runDailyCrawl({ ...options(), run: async ({ fileName }) => {
      if (fileName === "announcements-academic.json") await writeFile(path.join(directory, fileName), payload);
      return { exitCode: 0 };
    } });

    expect(await readFile(path.join(directory, "announcements-academic.json"))).toEqual(original);
    expect(health["announcements-academic.json"]?.errorCode).toBe("INVALID_DATA");
    expect(health["announcements-academic.json"]?.lastSuccessAt).toBe(PREVIOUS);
  });

  it("preserves previous health of skipped sources during a cafeteria-only run", async () => {
    const run = vi.fn<(source: { fileName: DailyCrawlDataFile }) => Promise<{ exitCode: number }>>()
      .mockResolvedValue({ exitCode: 0 });
    const health = await runDailyCrawl({ ...options(), mode: "cafeteria", run });

    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0][0]).toMatchObject({ fileName: "cafeteria-menu.json" });
    expect(health["announcements-academic.json"]).toEqual({
      status: "fresh", lastAttemptAt: PREVIOUS, lastSuccessAt: PREVIOUS,
    });
  });

  it("keeps all baselines and records stale health when every crawler fails", async () => {
    const health = await runDailyCrawl({ ...options(), run: async () => ({ exitCode: 1 }) });

    expect(Object.values(health)).toHaveLength(9);
    expect(Object.values(health).every((entry) => entry.status === "stale")).toBe(true);
    expect(health["announcements-sw.json"]?.lastSuccessAt).toBeUndefined();
    expect(await readFile(path.join(directory, "announcements-sw.json"))).toEqual(original);
  });

  it("restores a zero-exit incomplete department update without advancing its last success", async () => {
    await writeFile(healthPath, JSON.stringify({ files: {
      "announcements-departments.json": {
        status: "fresh", lastAttemptAt: PREVIOUS, lastSuccessAt: PREVIOUS,
      },
    } }));
    const health = await runDailyCrawl({ ...options(), run: async ({ fileName }) => {
      if (fileName === "announcements-departments.json") {
        await writeFile(path.join(directory, fileName), JSON.stringify(notice("불완전 신규")));
        return {
          exitCode: 0,
          incomplete: hasIncompleteCrawlOutput("[warn] 학과 공지 행의 필수 항목을 해석하지 못했습니다"),
        };
      }
      return { exitCode: 0 };
    } });

    expect(await readFile(path.join(directory, "announcements-departments.json"))).toEqual(original);
    expect(health["announcements-departments.json"]).toEqual({
      status: "stale", lastAttemptAt: ATTEMPT, lastSuccessAt: PREVIOUS, errorCode: "INCOMPLETE_SOURCE",
    });
  });

  it("restores AI metadata after its child partially writes and fails", async () => {
    const metadataPath = path.join(directory, "announcement-ai-metadata.json");
    const previousMetadata = await readFile(metadataPath);
    const health = await runDailyCrawl({ ...options(), mode: "ai", run: async () => {
      await writeFile(metadataPath, "partial AI metadata");
      return { exitCode: 1 };
    } });

    expect(await readFile(metadataPath)).toEqual(previousMetadata);
    expect(health["announcement-ai-metadata.json"]?.errorCode).toBe("CRAWLER_FAILED");
    expect(health["announcements-academic.json"]?.lastSuccessAt).toBe(PREVIOUS);
  });

  it("publishes a successful source after recovered retry logs", async () => {
    const health = await runDailyCrawl({ ...options(), run: async ({ fileName }) => {
      if (fileName === "announcements-academic.json") {
        await writeFile(path.join(directory, fileName), JSON.stringify(notice("재시도 성공 공지")));
        return { exitCode: 0, incomplete: hasIncompleteCrawlOutput("[retry] 요청 실패: upstream (500)\n크롤링 완료") };
      }
      return { exitCode: 0 };
    } });
    expect(health["announcements-academic.json"]).toEqual({
      status: "fresh", lastAttemptAt: ATTEMPT, lastSuccessAt: ATTEMPT,
    });
    expect(JSON.parse(await readFile(path.join(directory, "announcements-academic.json"), "utf8"))[0].title).toBe("재시도 성공 공지");
  });

  it("clears stale holiday health after a child recovers without changing skipped sources", async () => {
    const holidayPath = path.join(directory, "public-holidays.json");
    const githubOutputPath = path.join(directory, "github-output");
    const skippedFiles: DailyCrawlDataFile[] = [...NOTICE_FILES, "cafeteria-menu.json", "announcement-ai-metadata.json"];
    const baselines = await Promise.all(skippedFiles.map((fileName) => readFile(path.join(directory, fileName))));
    const previousNoticeHealth = { status: "fresh", lastAttemptAt: PREVIOUS, lastSuccessAt: PREVIOUS };
    await writeFile(healthPath, JSON.stringify({ files: {
      "announcements-academic.json": previousNoticeHealth,
      "public-holidays.json": { status: "stale", lastAttemptAt: PREVIOUS, lastSuccessAt: PREVIOUS, errorCode: "CRAWLER_FAILED" },
    } }));
    const recovered = JSON.parse(await readFile(holidayPath, "utf8"));
    recovered.lastSuccessAt = ATTEMPT;
    const fixturePath = path.join(directory, "holiday-retry.cjs");
    await writeFile(fixturePath, [
      `require("node:fs").writeFileSync(${JSON.stringify(holidayPath)}, ${JSON.stringify(JSON.stringify(recovered))});`,
      'process.stdout.write("[retry] [public-holidays] code=CONNECT_TIMEOUT year=2026 page=1 attempt=1\\n");',
    ].join("\n"));
    vi.spyOn(process.stdout, "write").mockReturnValue(true);
    const run = vi.fn(async (source: Parameters<typeof runCrawler>[0]) => runCrawler({
      ...source, command: "node", script: path.relative(path.resolve("scripts"), fixturePath),
    }));

    const health = await runDailyCrawl({ ...options(), mode: "holidays", run, githubOutputPath });

    expect(run).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ fileName: "public-holidays.json" }));
    expect(health["public-holidays.json"]).toEqual({ status: "fresh", lastAttemptAt: ATTEMPT, lastSuccessAt: ATTEMPT });
    expect(health["announcements-academic.json"]).toEqual(previousNoticeHealth);
    expect(await Promise.all(skippedFiles.map((fileName) => readFile(path.join(directory, fileName))))).toEqual(baselines);
    expect(JSON.parse(await readFile(holidayPath, "utf8")).lastSuccessAt).toBe(ATTEMPT);
    expect(console.warn).not.toHaveBeenCalled();
    expect(await readFile(githubOutputPath, "utf8")).toContain("holiday_result=recovered\n");
  });

  it("updates only holidays and preserves notice, cafeteria, AI bytes and skipped health", async () => {
    const skippedFiles: DailyCrawlDataFile[] = [...NOTICE_FILES, "cafeteria-menu.json", "announcement-ai-metadata.json"];
    const baselines = await Promise.all(skippedFiles.map((fileName) => readFile(path.join(directory, fileName))));
    const run = vi.fn(async ({ fileName }: { fileName: DailyCrawlDataFile }) => {
      const snapshot = JSON.parse(await readFile(path.join(directory, fileName), "utf8"));
      snapshot.lastSuccessAt = ATTEMPT;
      snapshot.holidays.push({ date: "2026-10-10", names: ["임시공휴일"] });
      await writeFile(path.join(directory, fileName), JSON.stringify(snapshot));
      return { exitCode: 0 };
    });
    const health = await runDailyCrawl({ ...options(), mode: "holidays", run });

    expect(run).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ fileName: "public-holidays.json" }));
    expect(await Promise.all(skippedFiles.map((fileName) => readFile(path.join(directory, fileName))))).toEqual(baselines);
    expect(health["announcements-academic.json"]?.lastSuccessAt).toBe(PREVIOUS);
    expect(health["public-holidays.json"]).toEqual({ status: "fresh", lastAttemptAt: ATTEMPT, lastSuccessAt: ATTEMPT });
  });

  it("runs the original sources when holiday publication has not been enabled", async () => {
    const holidayPath = path.join(directory, "public-holidays.json");
    const holidayBaseline = await readFile(holidayPath);
    const visited: DailyCrawlDataFile[] = [];
    const health = await runDailyCrawl({ ...options(), holidaysEnabled: false, run: async ({ fileName }) => {
      visited.push(fileName);
      return { exitCode: 0 };
    } });

    expect(visited).toHaveLength(8);
    expect(visited).not.toContain("public-holidays.json");
    expect(health["public-holidays.json"]).toBeUndefined();
    expect(await readFile(holidayPath)).toEqual(holidayBaseline);
  });

  it("fails a disabled holidays-only run before calling children or changing files and health", async () => {
    const run = vi.fn(async () => ({ exitCode: 0 }));
    const previousHealth = await readFile(healthPath);
    const previousData = await readFile(path.join(directory, "public-holidays.json"));
    await expect(runDailyCrawl({ ...options(), holidaysEnabled: false, mode: "holidays", run })).rejects.toThrow("PUBLIC_HOLIDAYS_ENABLED");
    expect(run).not.toHaveBeenCalled();
    expect(await readFile(healthPath)).toEqual(previousHealth);
    expect(await readFile(path.join(directory, "public-holidays.json"))).toEqual(previousData);
  });

  it.each([
    { exitCode: 0, previousStatus: "fresh", lastSuccessAt: PREVIOUS, result: "first-failure", freshness: "within-freshness-window" },
    { exitCode: 1, previousStatus: "stale", lastSuccessAt: "2026-09-30T03:00:00.000Z", result: "still-stale", freshness: "overdue" },
    { exitCode: 1, previousStatus: "stale", lastSuccessAt: undefined, result: "still-stale", freshness: "no-recorded-success" },
  ])("preserves the holiday baseline and reports $result with $freshness", async ({ exitCode, previousStatus, lastSuccessAt, result, freshness }) => {
    const holidayPath = path.join(directory, "public-holidays.json");
    const githubOutputPath = path.join(directory, "github-output");
    const holidayBaseline = await readFile(holidayPath);
    await writeFile(healthPath, JSON.stringify({ files: {
      "public-holidays.json": { status: previousStatus, lastAttemptAt: PREVIOUS, lastSuccessAt },
    } }));
    const health = await runDailyCrawl({ ...options(), mode: "holidays", githubOutputPath, run: async () => {
      await writeFile(holidayPath, "partial holiday snapshot");
      return { exitCode };
    } });

    const errorCode = exitCode === 0 ? "INVALID_DATA" : "CRAWLER_FAILED";
    expect(await readFile(holidayPath)).toEqual(holidayBaseline);
    expect(health["public-holidays.json"]).toEqual({
      status: "stale", lastAttemptAt: ATTEMPT, lastSuccessAt, errorCode,
    });
    expect(await readFile(githubOutputPath, "utf8")).toBe(
      `holiday_result=${result}\nholiday_health=lastAttemptAt=${ATTEMPT}, lastSuccessAt=${lastSuccessAt ?? "unknown"}, freshness=${freshness}, errorCode=${errorCode}\n`,
    );
  });

  it.each(["cafeteria", "ai"] as const)("leaves holiday bytes and health unchanged during %s runs", async (mode) => {
    const holidayPath = path.join(directory, "public-holidays.json");
    const githubOutputPath = path.join(directory, "github-output");
    const holidayBaseline = await readFile(holidayPath);
    const previousHealth = { status: "stale", lastAttemptAt: PREVIOUS, lastSuccessAt: PREVIOUS, errorCode: "CRAWLER_FAILED" };
    await writeFile(healthPath, JSON.stringify({ files: { "public-holidays.json": previousHealth } }));
    const run = vi.fn(async () => ({ exitCode: 0 }));
    const health = await runDailyCrawl({ ...options(), mode, run, githubOutputPath });

    expect(await readFile(holidayPath)).toEqual(holidayBaseline);
    expect(health["public-holidays.json"]).toEqual(previousHealth);
    expect(run.mock.calls).toHaveLength(1);
    await expect(readFile(githubOutputPath)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("preserves AI health and bytes without running the child when AI is disabled", async () => {
    const previousAiHealth = {
      status: "stale", lastAttemptAt: PREVIOUS, lastSuccessAt: PREVIOUS,
      errorCode: "INCOMPLETE_SOURCE",
    };
    await writeFile(healthPath, JSON.stringify({ files: {
      "announcement-ai-metadata.json": previousAiHealth,
    } }));
    const metadataPath = path.join(directory, "announcement-ai-metadata.json");
    const previousMetadata = await readFile(metadataPath);
    const run = vi.fn(async () => ({ exitCode: 0 }));

    const health = await runDailyCrawl({ ...options(), mode: "ai", aiEnabled: false, run });

    expect(run).not.toHaveBeenCalled();
    expect(health["announcement-ai-metadata.json"]).toEqual(previousAiHealth);
    expect(await readFile(metadataPath)).toEqual(previousMetadata);
  });

  it("stops before running children when any selected baseline is invalid", async () => {
    const run = vi.fn(async () => ({ exitCode: 0 }));
    await writeFile(path.join(directory, "announcements-sw.json"), "invalid baseline");

    await expect(runDailyCrawl({ ...options(), run })).rejects.toThrow();
    expect(run).not.toHaveBeenCalled();
  });

  it("recognizes known incomplete-source logs without treating a closed cafeteria as a failure", () => {
    expect(hasIncompleteCrawlOutput("  [warn] 요청 오류: upstream timeout")).toBe(true);
    expect(hasIncompleteCrawlOutput("  [retry] 요청 오류: upstream timeout")).toBe(false);
    expect(hasIncompleteCrawlOutput("  ⚠️ 공지사항 링크를 찾지 못했습니다")).toBe(true);
    expect(hasIncompleteCrawlOutput("학과 홈페이지 매칭 결과가 없어 기존 데이터를 유지했습니다")).toBe(true);
    expect(hasIncompleteCrawlOutput("[Announcement AI] generation failed")).toBe(true);
    expect(hasIncompleteCrawlOutput("ℹ️ 공식 페이지에 메뉴 정보가 없어 운영 없음으로 저장합니다.")).toBe(false);
  });
});
