import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getMatchingAnnouncementAiSummary } from "../lib/server/announcement-ai";
import { fetchAnnouncementDetailContent, loadLocalEnvFiles } from "./generate_announcement_ai_summaries.mjs";

const localWindows = process.platform === "win32" && !process.env.CI;
const generatorTestOptions = localWindows ? { timeout: 15_000 } : {};
const SCRIPT_PATH = path.resolve(
  process.cwd(),
  "scripts",
  "generate_announcement_ai_summaries.mjs",
);
const SOURCE_FILES = [
  "announcements-academic.json",
  "announcements-campus-life.json",
  "announcements-scholarship.json",
  "announcements-events.json",
  "announcements-departments.json",
  "announcements-sw.json",
  "announcements-uisp.json",
];
const UISP_HOSTNAME = "source.example.invalid";
const UISP_BOARD_URL = `https://${UISP_HOSTNAME}/bbs/board.php?bo_table=notice`;
const temporaryDirectories = [];

afterEach(async () => {
  vi.unstubAllGlobals();
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true, maxRetries: 3 }),
    ),
  );
});

describe("announcement local environment", () => {
  it("uses standard env syntax, existing exports and local-file precedence within the whitelist", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "syu-campus-announcement-ai-"));
    temporaryDirectories.push(directory);
    await writeFile(path.join(directory, ".env.local"), [
      "# OPENAI_API_KEY=commented",
      'export OPENAI_API_KEY="fixture#value" # inline comment',
      "ANNOUNCEMENT_AI_ENABLED=false # disabled",
      "ANNOUNCEMENT_AI_REFRESH_SINCE='2026-10-01\n'",
      "UNRELATED_SCRIPT_ENV=untrusted",
      "GITHUB_STEP_SUMMARY=untrusted-write-path",
    ].join("\r\n"));
    await writeFile(path.join(directory, ".env"), "OPENAI_API_KEY=fallback\nANNOUNCEMENT_AI_ENABLED=true\nANNOUNCEMENT_AI_LIMIT=2");
    const environment = { ANNOUNCEMENT_AI_LIMIT: "7" };
    loadLocalEnvFiles(directory, environment);
    expect(environment).toEqual({
      OPENAI_API_KEY: "fixture#value", ANNOUNCEMENT_AI_ENABLED: "false",
      ANNOUNCEMENT_AI_REFRESH_SINCE: "2026-10-01\n", ANNOUNCEMENT_AI_LIMIT: "7",
    });
  });
});

describe("school announcement detail redirects", () => {
  const content = "학교 공지사항 본문입니다. ".repeat(12).trim();
  const html = () => new Response(`<article><p>${content}</p></article>`, {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
  const redirect = (location) => new Response(null, { status: 302, headers: { location } });

  it("extracts UISP content without emitting its origin or surrounding board navigation", async () => {
    const hostname = "uisp-fixture.invalid";
    const url = `http://${hostname}/bbs/board.php?bo_table=notice&wr_id=744`;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(`<article><h2>게시판 메뉴</h2><div id="bo_v_con"><p>${content} ${url}</p></div><footer>다음 글</footer></article>`, { headers: { "content-type": "text/html" } })));
    const result = await fetchAnnouncementDetailContent(url, 1000, hostname);
    expect(result).toContain(content);
    expect(result).not.toMatch(/게시판 메뉴|다음 글|uisp-fixture\.invalid/);
  });

  it("stops a private detail redirect and omits its address from errors", async () => {
    const hostname = "uisp-fixture.invalid";
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetchMock = vi.fn().mockResolvedValueOnce(redirect("https://elsewhere.invalid/"));
    vi.stubGlobal("fetch", fetchMock);
    const result = await fetchAnnouncementDetailContent(`http://${hostname}/bbs/board.php?bo_table=notice&wr_id=744`, 1000, hostname);
    expect(result).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("UISP detail fetch failed");
    warn.mockRestore();
  });

  it("keeps relative school redirects and HTTP to HTTPS upgrades within one timeout", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(redirect("https://www.syu.ac.kr/notice/1"))
      .mockResolvedValueOnce(redirect("../notice/2"))
      .mockResolvedValueOnce(html());
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchAnnouncementDetailContent("http://www.syu.ac.kr/notice/1", 1000)).toBe(content);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "http://www.syu.ac.kr/notice/1", "https://www.syu.ac.kr/notice/1", "https://www.syu.ac.kr/notice/2",
    ]);
    const options = fetchMock.mock.calls.map(([, option]) => option);
    expect(options.every((option) => option.redirect === "manual" && option.signal === options[0].signal)).toBe(true);
  });

  it.each(["https://external.example/notice", "https://syu.ac.kr.external.example/notice", "https://user:password@www.syu.ac.kr/notice", "https://www.syu.ac.kr:8443/notice"])(
    "blocks disallowed hop %s before requesting it", async (target) => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const fetchMock = vi.fn().mockResolvedValueOnce(redirect("/notice/2")).mockResolvedValueOnce(redirect(target));
      vi.stubGlobal("fetch", fetchMock);
      expect(await fetchAnnouncementDetailContent("https://www.syu.ac.kr/notice/1", 1000)).toBeNull();
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        "https://www.syu.ac.kr/notice/1", "https://www.syu.ac.kr/notice/2",
      ]);
    },
  );

  it("bounds school redirect loops", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetchMock = vi.fn().mockImplementation(async () => redirect("/notice/loop"));
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchAnnouncementDetailContent("https://www.syu.ac.kr/notice/1", 1000)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });
});

async function runGenerator(overrides, fixtures = {}) {
  const directory = await mkdtemp(
    path.join(tmpdir(), "syu-campus-announcement-ai-"),
  );
  temporaryDirectories.push(directory);
  const dataDirectory = path.join(directory, "public", "data");
  await mkdir(dataDirectory, { recursive: true });
  await Promise.all(
    SOURCE_FILES.map((fileName) =>
      writeFile(
        path.join(dataDirectory, fileName),
        `${JSON.stringify(fixtures.sources?.[fileName] || [])}\n`,
        "utf8",
      ),
    ),
  );
  if (fixtures.metadata) {
    await writeFile(
      path.join(dataDirectory, "announcement-ai-metadata.json"),
      `${JSON.stringify(fixtures.metadata)}\n`,
      "utf8",
    );
  }

  const preload = fixtures.openAiResponse ? ["--import", `data:text/javascript,${encodeURIComponent(`
    globalThis.fetch = async (request) => {
      if (String(request) !== "https://model.example.invalid/v1/responses") {
        throw new Error("Unexpected fetch in test fixture");
      }
      return Response.json(${JSON.stringify(fixtures.openAiResponse)});
    };
  `)}`] : [];
  // Wait for the child to release its working directory even when it times out.
  const stdout = execFileSync(process.execPath, [...preload, SCRIPT_PATH], {
    cwd: directory,
    encoding: "utf8",
    stdio: "pipe",
    timeout: localWindows ? 12_000 : 5_000,
    killSignal: "SIGKILL",
    env: {
      ...process.env,
      OPENAI_API_KEY: "",
      OPENAI_BASE_URL: "https://model.example.invalid/v1",
      ANNOUNCEMENT_AI_DELAY_MS: "0",
      UISP_NOTICE_BOARD_URL: "",
      ...overrides,
    },
  });
  if (fixtures.expectedCandidates !== undefined) {
    expect(stdout).toContain(`Announcement AI summary candidates: ${fixtures.expectedCandidates}/`);
  }

  return JSON.parse(
    await readFile(
      path.join(dataDirectory, "announcement-ai-metadata.json"),
      "utf8",
    ),
  );
}

describe("announcement AI metadata artifact", generatorTestOptions, () => {
  it.each([
    ["reused", UISP_BOARD_URL],
    ["generated", UISP_BOARD_URL],
    ["reused", ""],
    ["reused", "malformed"],
  ])("protects a %s UISP summary with configuration %s", async (mode, boardUrl) => {
    const hostname = UISP_HOSTNAME;
    const encodedHostname = hostname.replace(".", "%252E");
    const announcement = {
      id: "uisp-744", title: "프로그램 안내", date: "2026.11.06", author: "대학혁신지원사업단",
      content: "재학생 프로그램 신청 안내", category: "uisp",
    };
    const summarySuffix = ` a@b.co https://${hostname}/x`;
    const summaryText = "가".repeat(120 - summarySuffix.length);
    const summary = {
      summary: `${summaryText}${summarySuffix}`,
      target: hostname.toUpperCase(),
      deadline: `신청 기간 ${hostname} 확인`,
      requiredAction: `원문 확인 ${encodedHostname}`,
      keywords: [hostname, "프로그램"],
      importance: "normal",
      confidence: "medium",
    };
    const sourceHash = createHash("sha256").update([
      "uisp", announcement.title, announcement.date, announcement.author, announcement.content, "",
    ].join("\n")).digest("hex").slice(0, 16);
    const key = `uisp:${announcement.id}`;

    const result = await runGenerator({
      PUBLIC_UISP_ENABLED: "true",
      UISP_NOTICE_BOARD_URL: boardUrl,
      ANNOUNCEMENT_AI_ENABLED: mode === "generated" ? "true" : "false",
      ANNOUNCEMENT_DETAIL_FETCH_ENABLED: "false",
      OPENAI_API_KEY: mode === "generated" ? "fixture-key" : "",
    }, {
      sources: { "announcements-uisp.json": [announcement] },
      expectedCandidates: mode === "generated" ? 1 : 0,
      ...(mode === "generated"
        ? { openAiResponse: { status: "completed", model: hostname, output: [], output_text: JSON.stringify(summary) } }
        : { metadata: { version: 1, items: { [key]: {
          ...summary, sourceHash, generatedAt: "2026-11-06T00:00:00Z", model: hostname,
          legacyField: { [encodedHostname]: true }, [hostname]: "legacy provenance",
        } } } }),
    });

    if (boardUrl !== UISP_BOARD_URL) {
      expect(result.items[key]).toBeUndefined();
      return;
    }

    expect(result.items[key]).toMatchObject({
      summary: `${summaryText} [연락처는 원문 확인]`,
      target: "unknown",
      deadline: "신청 기간 확인",
      requiredAction: "unknown",
      keywords: ["프로그램", "원문 확인"],
      sourceHash,
    });
    const serialized = JSON.stringify(result).toLowerCase();
    expect(serialized).not.toContain(hostname);
    expect(serialized).not.toContain(encodedHostname.toLowerCase());
  });

  it.each([
    ["", UISP_BOARD_URL, 0],
    ["true", "", 0],
    ["true", "malformed", 0],
    ["true", UISP_BOARD_URL, 1],
  ])("gates new UISP candidates with flag %s and configuration %s", async (flag, boardUrl, expectedCandidates) => {
    await runGenerator({
      PUBLIC_UISP_ENABLED: flag, UISP_NOTICE_BOARD_URL: boardUrl, ANNOUNCEMENT_AI_ENABLED: "false",
    }, {
      sources: { "announcements-uisp.json": [{ id: "uisp-744", title: "프로그램 안내", date: "2026.11.06" }] },
      expectedCandidates,
    });
  });

  it("keeps different UISP posts distinct and resolves the same summaries at runtime", async () => {
    const hash = value => createHash("sha256").update(value).digest("hex").slice(0, 16);
    const announcements = [743, 744].map(id => ({
      id: `uisp-${id}`, category: "uisp", title: "프로그램 안내", date: "2026.11.06",
      author: "대학혁신지원사업단", content: "", views: 0, isImportant: false, isPinned: false,
    }));
    const items = Object.fromEntries(announcements.map(item => [`uisp:${item.id}`, {
      summary: `프로그램 안내 ${item.id}`, target: "재학생", deadline: "unknown", requiredAction: "원문 확인",
      keywords: ["프로그램", "원문 확인"], importance: "normal", confidence: "low", generatedAt: "2026-11-06T00:00:00Z",
      sourceHash: hash([item.category, item.title, item.date, item.author, item.content, ""].join("\n")),
    }]));
    const result = await runGenerator({ ANNOUNCEMENT_AI_ENABLED: "false", UISP_NOTICE_BOARD_URL: UISP_BOARD_URL }, {
      sources: { "announcements-uisp.json": announcements }, metadata: { version: 1, items },
    });
    expect(result.items).toEqual(items);
    for (const item of announcements) {
      expect(getMatchingAnnouncementAiSummary(item, result.items)?.summary).toBe(`프로그램 안내 ${item.id}`);
    }
  });
  it("creates an empty artifact when AI generation is disabled", async () => {
    const metadata = await runGenerator({ ANNOUNCEMENT_AI_ENABLED: "false" });

    expect(metadata).toMatchObject({ version: 1, items: {} });
    expect(metadata.generatedAt).toEqual(expect.any(String));
  });

  it("creates an empty artifact when OPENAI_API_KEY is missing", async () => {
    const metadata = await runGenerator({ ANNOUNCEMENT_AI_ENABLED: "true" });

    expect(metadata).toMatchObject({ version: 1, items: {} });
    expect(metadata.generatedAt).toEqual(expect.any(String));
  });

  it("preserves an unchanged SUPILOT SW summary for future OpenAI runs", async () => {
    const announcement = {
      id: "sw-test",
      title: "SW 프로그램 안내",
      content: "",
      category: "sw",
      date: "2026.09.12",
      author: "SW중심대학사업단",
      views: 1,
      isImportant: false,
      isPinned: false,
    };
    const hash = (value) =>
      createHash("sha256").update(value).digest("hex").slice(0, 16);
    const key = `sw:legacy:${hash(
      [announcement.title, announcement.date, announcement.author].join("\n"),
    )}`;
    const item = {
      summary: "SW 프로그램을 안내합니다.",
      target: "unknown",
      deadline: "unknown",
      requiredAction: "원문 확인",
      keywords: ["SW", "프로그램"],
      importance: "normal",
      confidence: "low",
      generatedAt: "2026-09-12T00:00:00.000Z",
      sourceHash: hash(
        ["sw", announcement.title, announcement.date, announcement.author, "", ""].join(
          "\n",
        ),
      ),
      provider: "supilot",
    };

    const metadata = await runGenerator(
      { ANNOUNCEMENT_AI_ENABLED: "false" },
      {
        sources: { "announcements-sw.json": [announcement] },
        metadata: {
          version: 1,
          generatedAt: "2026-09-12T00:00:00.000Z",
          items: { [key]: item },
        },
      },
    );

    expect(metadata.items[key]).toEqual(item);
  });

  it("redacts contact details from preserved summaries", async () => {
    const announcement = {
      id: "academic-contact",
      title: "문의 안내",
      content: "",
      category: "academic",
      date: "2026.09.12",
      author: "교무처",
      views: 1,
      isImportant: false,
      isPinned: false,
    };
    const hash = (value) =>
      createHash("sha256").update(value).digest("hex").slice(0, 16);
    const key = `academic:legacy:${hash(
      [announcement.title, announcement.date, announcement.author].join("\n"),
    )}`;
    const item = {
      summary: "student@example.com 또는 010-1234-5678로 문의하세요.",
      target: "재학생",
      deadline: "unknown",
      requiredAction: "담당자에게 문의",
      keywords: ["문의", "학사"],
      importance: "normal",
      confidence: "low",
      generatedAt: "2026-09-12T00:00:00.000Z",
      sourceHash: hash(
        ["academic", announcement.title, announcement.date, announcement.author, "", ""].join(
          "\n",
        ),
      ),
      provider: "supilot",
    };

    const metadata = await runGenerator(
      { ANNOUNCEMENT_AI_ENABLED: "false" },
      {
        sources: { "announcements-academic.json": [announcement] },
        metadata: {
          version: 1,
          generatedAt: "2026-09-12T00:00:00.000Z",
          items: { [key]: item },
        },
      },
    );

    expect(JSON.stringify(metadata.items[key])).not.toMatch(
      /student@example\.com|010-1234-5678/,
    );
  });
});
// @vitest-environment node
