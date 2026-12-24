// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StudentRestaurantMenu } from "../lib/student-restaurant";
import { runStudentRestaurantCollection } from "./collect-student-restaurant";
import { studentRestaurantHash } from "./student-restaurant";

const apiUrl = "https://source.invalid/mobileapp/shop/165";
const source = {
  shopEntities: [{ shopId: 165, menuLinkType: { code: "IMAGE" }, uploadFileName: "/uploadimages/sikdan/fixture.png" }],
};
const image = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1]);

function mockFetch(bytes = image, lastModified?: string) {
  return vi.fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(JSON.stringify(source), { headers: { "content-type": "application/json" } }))
    .mockResolvedValueOnce(new Response(bytes, { headers: { "content-type": "image/png", ...(lastModified ? { "last-modified": lastModified } : {}) } }));
}

describe("collect-student-restaurant CLI", () => {
  let root: string;
  let githubOutput: string;
  let githubSummary: string;
  let outputPath: string;
  let statePath: string;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-16T00:00:00Z"));
    root = await mkdtemp(path.join(os.tmpdir(), "manna-cli-"));
    githubOutput = path.join(root, "github-output");
    githubSummary = path.join(root, "github-summary");
    outputPath = path.join(root, "public", "cafeteria", "student-restaurant-1.json");
    statePath = path.join(root, ".cache", "student-restaurant", "state.json");
  });

  afterEach(async () => {
    vi.useRealTimers();
    await rm(root, { recursive: true, force: true });
  });

  const baseMenu: StudentRestaurantMenu = {
    updatedAt: "2026-12-16T00:00:00Z",
    weekStart: "2026-12-14",
    days: [
      { date: "2026-12-14", breakfast: [], lunch: ["김치찌개"], dinner: null },
      { date: "2026-12-18", breakfast: [], lunch: ["불고기"], dinner: null },
    ],
  };

  it("writes updated data, GITHUB_OUTPUT, and a one-line GITHUB_STEP_SUMMARY on normal refresh", async () => {
    const logs: string[] = [];
    const errors: string[] = [];
    const exitCode = await runStudentRestaurantCollection({
      cwd: root,
      env: {
        HAKSIK_API_URL: apiUrl,
        GITHUB_OUTPUT: githubOutput,
        GITHUB_STEP_SUMMARY: githubSummary,
      },
      request: mockFetch(),
      analyze: async () => baseMenu,
      log: (message) => logs.push(message),
      error: (message) => errors.push(message),
    });

    expect(exitCode).toBe(0);
    expect(errors).toEqual([]);
    expect(logs.some((line) => line.startsWith("::warning::"))).toBe(false);
    expect(JSON.parse(await readFile(outputPath, "utf8"))).toEqual(baseMenu);
    expect(await readFile(githubOutput, "utf8")).toBe(
      "status=updated\ncollected_date=2026-12-18\nexpected_date=2026-12-16\nstate_updated=true\n",
    );
    expect((await readFile(githubSummary, "utf8")).trim()).toBe(
      "만나의집(기숙사 식당): status=updated | 기준일=2026-12-18 | 기대일=2026-12-16",
    );
  });

  it("exits 0 with warning annotation, no-op data preservation, and skipped_stale summary when menu date is stale", async () => {
    const env = {
      HAKSIK_API_URL: apiUrl,
      GITHUB_OUTPUT: githubOutput,
      GITHUB_STEP_SUMMARY: githubSummary,
    };
    expect(await runStudentRestaurantCollection({
      cwd: root,
      env,
      request: mockFetch(),
      analyze: async () => baseMenu,
      log: () => {},
      error: () => {},
    })).toBe(0);
    const savedOutput = await readFile(outputPath, "utf8");
    const savedState = await readFile(statePath, "utf8");

    // Advance to winter vacation Wednesday (2026-12-23 KST) while server still returns last week's menu.
    vi.setSystemTime(new Date("2026-12-23T00:00:00Z"));
    const staleOutput = path.join(root, "stale-output");
    const staleSummary = path.join(root, "stale-summary");
    const logs: string[] = [];
    const errors: string[] = [];
    const analyze = vi.fn().mockResolvedValue(baseMenu);

    const cachedExit = await runStudentRestaurantCollection({
      cwd: root,
      env: { ...env, GITHUB_OUTPUT: staleOutput, GITHUB_STEP_SUMMARY: staleSummary },
      request: mockFetch(),
      analyze,
      log: (message) => logs.push(message),
      error: (message) => errors.push(message),
    });

    expect(cachedExit).toBe(0);
    expect(analyze).not.toHaveBeenCalled();
    expect(errors).toEqual([]);
    expect(logs).toContain("::warning::이전 일자 유지: 수집일 2026-12-18 / 기대일 2026-12-23");
    expect(logs.some((line) => line.includes("이전 일자 유지: 수집일 2026-12-18 / 기대일 2026-12-23") && !line.startsWith("::warning::"))).toBe(true);
    expect(await readFile(staleOutput, "utf8")).toBe(
      "status=skipped_stale\ncollected_date=2026-12-18\nexpected_date=2026-12-23\nstate_updated=false\n",
    );
    expect((await readFile(staleSummary, "utf8")).trim()).toBe(
      "만나의집(기숙사 식당): status=skipped_stale | 기준일=2026-12-18 | 기대일=2026-12-23",
    );
    expect(await readFile(outputPath, "utf8")).toBe(savedOutput);
    expect(await readFile(statePath, "utf8")).toBe(savedState);

    // If image bytes change and AI re-parses an older week, keep existing output intact, record staleSkip, and skip OCR next time.
    const changedBytes = Buffer.concat([image, Buffer.from([9])]);
    const olderMenu: StudentRestaurantMenu = {
      updatedAt: "2026-12-23T00:00:00Z",
      weekStart: "2026-12-14",
      days: [{ date: "2026-12-17", breakfast: [], lunch: ["이전 주 메뉴"], dinner: null }],
    };
    const freshStaleLogs: string[] = [];
    const freshStaleOutput = path.join(root, "fresh-stale-output");
    const freshStaleSummary = path.join(root, "fresh-stale-summary");
    const freshAnalyze = vi.fn().mockResolvedValue(olderMenu);
    const freshExit = await runStudentRestaurantCollection({
      cwd: root,
      env: { ...env, GITHUB_OUTPUT: freshStaleOutput, GITHUB_STEP_SUMMARY: freshStaleSummary },
      request: mockFetch(changedBytes),
      analyze: freshAnalyze,
      log: (message) => freshStaleLogs.push(message),
      error: (message) => errors.push(message),
    });

    expect(freshExit).toBe(0);
    expect(freshAnalyze).toHaveBeenCalledTimes(1);
    expect(errors).toEqual([]);
    expect(freshStaleLogs).toContain("::warning::이전 일자 유지: 수집일 2026-12-17 / 기대일 2026-12-23");
    expect(await readFile(freshStaleOutput, "utf8")).toBe(
      "status=skipped_stale\ncollected_date=2026-12-17\nexpected_date=2026-12-23\nstate_updated=true\n",
    );
    expect((await readFile(freshStaleSummary, "utf8")).trim()).toBe(
      "만나의집(기숙사 식당): status=skipped_stale | 기준일=2026-12-17 | 기대일=2026-12-23",
    );
    expect(await readFile(outputPath, "utf8")).toBe(savedOutput);
    expect(JSON.parse(await readFile(statePath, "utf8"))).toMatchObject({
      ...JSON.parse(savedState),
      staleSkip: {
        imageHash: studentRestaurantHash(changedBytes),
        collectedDate: "2026-12-17",
        latestAnyDate: "2026-12-17",
      },
    });

    const repeatOutput = path.join(root, "repeat-stale-output");
    const repeatExit = await runStudentRestaurantCollection({
      cwd: root,
      env: { ...env, GITHUB_OUTPUT: repeatOutput, GITHUB_STEP_SUMMARY: path.join(root, "repeat-stale-summary") },
      request: mockFetch(changedBytes),
      analyze: freshAnalyze,
      log: () => {},
      error: (message) => errors.push(message),
    });
    expect(repeatExit).toBe(0);
    expect(freshAnalyze).toHaveBeenCalledTimes(1);
    expect(await readFile(repeatOutput, "utf8")).toBe(
      "status=skipped_stale\ncollected_date=2026-12-17\nexpected_date=2026-12-23\nstate_updated=false\n",
    );
  });

  it("exits 1 when manual reviewed_menu_json contains only stale dates", async () => {
    vi.setSystemTime(new Date("2026-12-23T00:00:00Z"));
    const eventPath = path.join(root, "event.json");
    await writeFile(eventPath, JSON.stringify({
      inputs: {
        reviewed_menu_json: JSON.stringify(baseMenu),
        reviewed_image_sha256: studentRestaurantHash(image),
      },
    }));
    const reviewOutput = path.join(root, "review-output");
    const reviewSummary = path.join(root, "review-summary");
    const errors: string[] = [];
    const exitCode = await runStudentRestaurantCollection({
      cwd: root,
      env: {
        HAKSIK_API_URL: apiUrl,
        GITHUB_EVENT_NAME: "workflow_dispatch",
        GITHUB_EVENT_PATH: eventPath,
        GITHUB_OUTPUT: reviewOutput,
        GITHUB_STEP_SUMMARY: reviewSummary,
      },
      request: mockFetch(image, "Sun, 13 Dec 2026 22:00:00 GMT"),
      log: () => {},
      error: (message) => errors.push(message),
    });

    expect(exitCode).toBe(1);
    expect(errors[0]).toContain("STUDENT_RESTAURANT_INVALID_MENU_DATE");
    expect(await readFile(reviewOutput, "utf8")).toBe(
      "status=failed\ncollected_date=2026-12-18\nexpected_date=2026-12-23\nstate_updated=false\n",
    );
    expect((await readFile(reviewSummary, "utf8")).trim()).toBe(
      "만나의집(기숙사 식당): status=failed | 기준일=2026-12-18 | 기대일=2026-12-23",
    );
  });

  it("exits 1 and records failed summary on network errors, parsing failures, and future dates", async () => {
    const baseEnv = { HAKSIK_API_URL: apiUrl };
    expect(await runStudentRestaurantCollection({
      cwd: root,
      env: baseEnv,
      request: mockFetch(),
      analyze: async () => baseMenu,
      log: () => {},
      error: () => {},
    })).toBe(0);
    const savedOutput = await readFile(outputPath, "utf8");
    const savedState = await readFile(statePath, "utf8");

    const changedBytes = Buffer.concat([image, Buffer.from([3])]);
    const failureCases = [
      {
        name: "http-error",
        request: vi.fn<typeof fetch>().mockResolvedValue(new Response("down", { status: 503 })),
        analyze: async () => baseMenu,
        expectedError: "STUDENT_RESTAURANT_DOWNLOAD_FAILED",
        expectedDate: "none",
      },
      {
        name: "timeout-error",
        request: vi.fn<typeof fetch>().mockRejectedValue(new DOMException("The operation was aborted due to timeout", "TimeoutError")),
        analyze: async () => baseMenu,
        expectedError: "STUDENT_RESTAURANT_DOWNLOAD_FAILED",
        expectedDate: "none",
      },
      {
        name: "source-parse-error",
        request: vi.fn<typeof fetch>().mockResolvedValue(
          new Response("<html>changed layout</html>", { headers: { "content-type": "application/json" } }),
        ),
        analyze: async () => baseMenu,
        expectedError: "INVALID_STUDENT_RESTAURANT_SOURCE",
        expectedDate: "none",
      },
      {
        name: "menu-parse-error",
        request: mockFetch(changedBytes),
        analyze: async () => ({ ...baseMenu, weekStart: "broken-date" }) as StudentRestaurantMenu,
        expectedError: "STUDENT_RESTAURANT_ANALYSIS_FAILED",
        expectedDate: "none",
      },
      {
        name: "future-date",
        request: mockFetch(changedBytes),
        analyze: async () => ({
          updatedAt: "2026-12-16T00:00:00Z",
          weekStart: "2026-12-28",
          days: [{ date: "2026-12-28", breakfast: [], lunch: ["미래 식단"], dinner: null }],
        }),
        expectedError: "STUDENT_RESTAURANT_INVALID_MENU_DATE",
        expectedDate: "2026-12-28",
      },
    ];

    for (const testCase of failureCases) {
      const caseOutput = path.join(root, `${testCase.name}-output`);
      const caseSummary = path.join(root, `${testCase.name}-summary`);
      const logs: string[] = [];
      const errors: string[] = [];
      const exitCode = await runStudentRestaurantCollection({
        cwd: root,
        env: { ...baseEnv, GITHUB_OUTPUT: caseOutput, GITHUB_STEP_SUMMARY: caseSummary },
        request: testCase.request,
        analyze: testCase.analyze,
        log: (message) => logs.push(message),
        error: (message) => errors.push(message),
      });

      expect(exitCode, testCase.name).toBe(1);
      expect(logs.some((line) => line.startsWith("::warning::")), testCase.name).toBe(false);
      expect(errors[0], testCase.name).toContain(testCase.expectedError);
      expect(await readFile(caseOutput, "utf8"), testCase.name).toBe(
        `status=failed\ncollected_date=${testCase.expectedDate}\nexpected_date=2026-12-16\nstate_updated=false\n`,
      );
      expect((await readFile(caseSummary, "utf8")).trim(), testCase.name).toBe(
        `만나의집(기숙사 식당): status=failed | 기준일=${testCase.expectedDate} | 기대일=2026-12-16`,
      );
      expect(await readFile(outputPath, "utf8"), testCase.name).toBe(savedOutput);
      expect(await readFile(statePath, "utf8"), testCase.name).toBe(savedState);
    }

    const missingSummary = path.join(root, "missing-summary");
    const missingOutput = path.join(root, "missing-output");
    const missingErrors: string[] = [];
    const missingExit = await runStudentRestaurantCollection({
      cwd: root,
      env: { GITHUB_OUTPUT: missingOutput, GITHUB_STEP_SUMMARY: missingSummary },
      log: () => {},
      error: (message) => missingErrors.push(message),
    });
    expect(missingExit).toBe(1);
    expect(missingErrors[0]).toContain("Missing required environment variables: HAKSIK_API_URL, OPENAI_API_KEY");
    expect(await readFile(missingOutput, "utf8")).toBe(
      "status=failed\ncollected_date=none\nexpected_date=2026-12-16\nstate_updated=false\n",
    );
    expect((await readFile(missingSummary, "utf8")).trim()).toBe(
      "만나의집(기숙사 식당): status=failed | 기준일=none | 기대일=2026-12-16",
    );
  });
});
