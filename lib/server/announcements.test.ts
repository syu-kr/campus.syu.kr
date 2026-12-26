import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Announcement } from "@/types";
import type { ActivePublicData } from "./public-data-storage";

const mocks = vi.hoisted(() => ({ read: vi.fn(), firebase: vi.fn(), attach: vi.fn(async (items: unknown[]) => items), preload: vi.fn() }));
vi.mock("./crawl-data", () => ({ readDailyCrawlDataSnapshot: mocks.read }));
vi.mock("./public-data-storage", () => ({ readFirebasePublicData: mocks.firebase }));
vi.mock("./announcement-ai", () => ({ attachAnnouncementAiSummaries: mocks.attach, preloadAnnouncementAiMetadata: mocks.preload }));

function notice(id: string, date: string, fields: Partial<Announcement> = {}): Announcement {
  return { id, title: id, author: "학생처", date, category: "academic", content: "본문", views: 0, isImportant: false, ...fields };
}

beforeEach(() => {
  vi.resetModules(); vi.useFakeTimers(); vi.setSystemTime(new Date("2026-10-05T00:00:00Z"));
  mocks.read.mockReset(); mocks.firebase.mockReset(); mocks.attach.mockClear(); mocks.preload.mockClear();
  mocks.read.mockResolvedValue({ source: "bundled-fallback", data: [notice("notice-1", "2026.09.21")] });
});
afterEach(() => { vi.useRealTimers(); });

it("rechecks all feeds but reuses the canonical index until one published array changes", async () => {
  const url = "https://example.org/post?x=1";
  const canonical = notice("a", "2026.10.05", { title: "같은 글", url });
  const alias = notice("s", "2026.10.05", { category: "sw", title: canonical.title, url: url + "#top" });
  const files: Record<string, Announcement[]> = {
    "announcements-academic.json": [canonical],
    "announcements-sw.json": [alias],
  };
  const empty: Announcement[] = [];
  mocks.read.mockImplementation(async (file: string) => ({ source: "firebase-storage", data: files[file] ?? empty }));
  const search = await import("@/lib/announcement-search");
  const build = vi.spyOn(search, "getAnnouncementCanonicalAliases");
  try {
    const { getAnnouncementById, getAnnouncementCanonicalPath } = await import("./announcements");
    expect(await getAnnouncementCanonicalPath(alias)).toBe("/announcements/academic/a");
    const first = await getAnnouncementById("sw", alias.id);
    vi.advanceTimersByTime(60_000);
    expect(await getAnnouncementCanonicalPath(alias)).toBe("/announcements/academic/a");
    expect(await getAnnouncementById("sw", alias.id)).toBe(first);
    expect(mocks.read).toHaveBeenCalledTimes(10);
    expect(build).toHaveBeenCalledTimes(1);

    files["announcements-academic.json"] = [{ ...canonical, title: "다른 글" }];
    vi.advanceTimersByTime(60_000);
    expect(await getAnnouncementCanonicalPath(alias)).toBe("/announcements/sw/s");
    expect(build).toHaveBeenCalledTimes(2);
    expect(mocks.read).toHaveBeenCalledTimes(15);
  } finally {
    build.mockRestore();
  }
});

it("surfaces a failed refresh and retries immediately without serving the old index", async () => {
  const data = [notice("a", "2026.10.05")];
  mocks.read.mockResolvedValue({ source: "firebase-storage", data, sourceHealth: { status: "fresh" } });
  const { getAnnouncementById } = await import("./announcements");
  const first = await getAnnouncementById("academic", "a");
  vi.advanceTimersByTime(60_000);
  mocks.read.mockRejectedValueOnce(new Error("offline"));
  await expect(getAnnouncementById("academic", "a")).rejects.toThrow("offline");
  expect(await getAnnouncementById("academic", "a")).toBe(first);
  expect(mocks.read).toHaveBeenCalledTimes(3);
});

it("updates collection health even when a feed reuses its array and never treats an outage as absence", async () => {
  const data = [notice("found", "2026.10.05")];
  const { getAnnouncementById, getAnnouncementPage } = await import("./announcements");
  const { AnnouncementSourceUnavailable } = await import("./announcement-unavailable");
  for (const status of ["fresh", "stale", "bundled", "fresh"] as const) {
    const source = status === "bundled" ? "bundled-fallback" : "firebase-storage";
    mocks.read.mockResolvedValue({ source, data, sourceHealth: { status: status === "bundled" ? "fresh" : status } });
    vi.advanceTimersByTime(60_000);
    expect((await getAnnouncementPage({ category: "academic" })).sources).toEqual([{ category: "academic", status }]);
    const missing = getAnnouncementById("academic", "missing", true);
    if (status === "fresh") await expect(missing).resolves.toBeNull();
    else await expect(missing).rejects.toBeInstanceOf(AnnouncementSourceUnavailable);
    expect(await getAnnouncementById("academic", "found", true)).toEqual(data[0]);
  }
  expect(mocks.read).toHaveBeenCalledTimes(4);
});

it("updates the last successful collection time without forcing new data to be published", async () => {
  const data = [notice("found", "2026.10.05")];
  const { getAnnouncementPage } = await import("./announcements");
  for (const lastSuccessAt of ["2026-10-05T00:00:00Z", "2026-10-05T00:01:00Z"]) {
    mocks.read.mockResolvedValue({ source: "firebase-storage", data, sourceHealth: { status: "fresh", lastSuccessAt } });
    vi.advanceTimersByTime(60_000);
    const page = await getAnnouncementPage({ category: "academic" });
    expect(page.sources).toEqual([{ category: "academic", status: "fresh", lastSuccessAt }]);
  }
});

it("serves UISP separately and includes its notices in home, search, details and sitemap", async () => {
  const item = notice("uisp-744", "2026.11.06", { category: "uisp", author: "대학혁신지원사업단" });
  mocks.read.mockImplementation(async (file: string) => ({ source: "bundled-fallback", data: file === "announcements-uisp.json" ? [item] : [] }));
  const { getAnnouncementPage, getAnnouncementSummary, getAnnouncementById, getAnnouncementSitemapItems } = await import("./announcements");
  expect((await getAnnouncementPage({ category: "uisp" })).items).toEqual([item]);
  expect((await getAnnouncementPage({ query: "대학혁신지원사업단" })).items).toEqual([item]);
  expect(await getAnnouncementSummary()).toEqual([item]);
  expect(await getAnnouncementById("uisp", item.id)).toEqual(item);
  expect(await getAnnouncementSitemapItems()).toEqual([{ category: "uisp", id: item.id }]);
});

it("reports the date of bundled notices when the published source fails", async () => {
  const { getAnnouncementPage } = await import("./announcements");
  const page = await getAnnouncementPage({ category: "academic" });
  expect(page.items).toHaveLength(1);
  expect(page.fallbackSources).toEqual([
    { category: "academic", latestDate: "2026.09.21" },
  ]);
  expect(page.sources).toEqual([{ category: "academic", status: "bundled" }]);
});

it("counts canonical public notices once before pagination and preserves searchable aliases and legacy entries", async () => {
  const academic = notice("academic-scholarship", "2026.11.26", {
    title: "2027학년도 1학기 국가장학금 신청",
    url: "https://www.syu.ac.kr/notice?board=school&idx=42&utm_source=home#article",
  });
  const alias = notice("scholarship-only", "2026.11.25", {
    category: "scholarship",
    content: "소득 연계 장학금 상세 신청 방법",
    url: "https://www.syu.ac.kr/notice?idx=42&gclid=test&board=school",
  });
  const different = notice("different-document", "2026.11.24", {
    title: academic.title,
    url: "https://www.syu.ac.kr/notice?board=school&idx=43",
  });
  const noUrl = notice("no-url", "2026.11.23", { title: academic.title });
  mocks.read.mockImplementation(async (file: string) => ({
    source: "github-pages",
    data: file === "announcements-academic.json" ? [academic, different, noUrl]
      : file === "announcements-scholarship.json" ? [alias] : [],
  }));

  const { getAnnouncementPage, getAnnouncementSummary, getAnnouncementById, getAnnouncementSitemapItems } = await import("./announcements");
  expect(await getAnnouncementPage({ limit: 2 })).toMatchObject({ total: 3, totalPages: 2, items: [academic, different] });
  expect(await getAnnouncementPage({ page: 2, limit: 2 })).toMatchObject({ total: 3, items: [noUrl] });
  expect(await getAnnouncementPage({ query: "소득 연계" })).toMatchObject({ total: 1, items: [academic] });
  expect(await getAnnouncementSummary(2)).toEqual([academic, different]);
  expect((await getAnnouncementPage({ category: "scholarship" })).items).toEqual([alias]);
  expect(await getAnnouncementById("scholarship", alias.id)).toEqual(alias);
  expect(await getAnnouncementSitemapItems()).toContainEqual({ category: "scholarship", id: alias.id });
});

it("reports the health of each displayed source without inferring dates or forwarding crawler diagnostics", async () => {
  const lastSuccessAt = "2026-10-03T22:00:00Z";
  const lastAttemptAt = "2026-10-04T22:00:00Z";
  mocks.read.mockImplementation(async (file: string) => ({
    source: "github-pages",
    data: [notice(file, "2026.10.03")],
    publishedAt: "2026-10-05T00:00:00Z",
    sourceHealth: file === "announcements-uisp.json"
      ? { status: "stale", lastSuccessAt, lastAttemptAt, errorCode: "CRAWLER_FAILED" }
      : file === "announcements-academic.json"
        ? { status: "fresh", lastSuccessAt: lastAttemptAt, lastAttemptAt }
        : undefined,
  }));
  const { getAnnouncementPage, getAnnouncementSummaryWithSources } = await import("./announcements");
  const { sources } = await getAnnouncementSummaryWithSources();
  expect(sources).toEqual([
    { category: "academic", status: "fresh", lastSuccessAt: lastAttemptAt },
    { category: "campus", status: "unknown" },
    { category: "scholarship", status: "unknown" },
    { category: "sw", status: "unknown" },
    { category: "uisp", status: "stale", lastSuccessAt },
  ]);
  expect((await getAnnouncementPage({ category: "uisp" })).sources).toEqual([sources[4]]);
  expect(mocks.read).toHaveBeenCalledTimes(5);
});

it("keeps pinned home data and health separate from the regular indexes across expiry", async () => {
  const lastSuccessAt = "2026-10-02T22:00:00Z";
  const active: ActivePublicData = {
    manifest: {
      schemaVersion: 1, version: "pinned", publishedAt: "2026-10-04T12:00:00Z", retainedVersions: ["pinned"],
      files: { "announcements-academic.json": { path: "announcements-academic.json", sha256: "a".repeat(64), size: 1 } },
      sourceHealth: { "announcements-academic.json": { status: "stale", lastSuccessAt, lastAttemptAt: "2026-10-03T22:00:00Z" } },
    },
    revision: 1,
  };
  const live = [notice("a", "2026.10.01", { title: "live" })];
  const empty: Announcement[] = [];
  mocks.read.mockImplementation(async (file: string) => ({
    source: "firebase-storage", data: file === "announcements-academic.json" ? live : empty,
    sourceHealth: { status: "fresh" },
  }));
  mocks.firebase.mockResolvedValue({ data: [notice("a", "2026.10.01", { title: "pinned" })] });
  const { getAnnouncementSummaryWithSources, getAnnouncementPage } = await import("./announcements");
  const first = await getAnnouncementPage({ category: "all" });
  expect(first.items[0].title).toBe("live");
  mocks.read.mockClear();
  const feed = await getAnnouncementSummaryWithSources(12, active);
  expect(feed.items[0].title).toBe("pinned");
  expect(feed.sources[0]).toEqual({ category: "academic", status: "stale", lastSuccessAt });
  expect(mocks.firebase).toHaveBeenCalledExactlyOnceWith("announcements-academic.json", active);
  expect(mocks.read).not.toHaveBeenCalledWith("announcements-academic.json");
  expect(mocks.attach).toHaveBeenLastCalledWith(expect.any(Array), active);

  vi.advanceTimersByTime(60_000);
  mocks.read.mockClear();
  const sorts = vi.spyOn(Array.prototype, "sort");
  try {
    const refreshed = await getAnnouncementPage({ category: "all" });
    expect(sorts).not.toHaveBeenCalled();
    expect(mocks.read).toHaveBeenCalledTimes(5);
    expect(refreshed.items[0]).toBe(first.items[0]);
    expect(refreshed.sources[0].status).toBe("fresh");
  } finally {
    sorts.mockRestore();
  }
});

it("indexes the first matching detail without sorting and refreshes it with the source", async () => {
  const first = notice("shared-id", "2026.10.01");
  const duplicate = notice("shared-id", "2026.10.05", { title: "duplicate", isPinned: true });
  mocks.read.mockResolvedValue({ source: "github-pages", data: [first, duplicate] });
  const { getAnnouncementById, getAnnouncementPage } = await import("./announcements");

  const sorts = vi.spyOn(Array.prototype, "sort");
  const dates = vi.spyOn(Date.prototype, "getTime");
  try {
    const detail = await getAnnouncementById("academic", "shared-id");
    expect(sorts.mock.calls.length).toBe(0);
    expect(dates.mock.calls.length).toBe(0);
    expect(detail).toEqual(first);
  } finally {
    sorts.mockRestore();
    dates.mockRestore();
  }
  expect((await getAnnouncementPage({ category: "academic" })).items).toEqual([duplicate, first]);

  const updated = { ...first, content: "새 본문" };
  mocks.read.mockResolvedValue({ source: "github-pages", data: [updated] });
  vi.advanceTimersByTime(60_000);
  expect(await getAnnouncementById("academic", "shared-id")).toEqual(updated);
});

it("preserves category priorities, global dates, stable ties and pagination while reusing sorted sources", async () => {
  mocks.read.mockImplementation(async (file: string) => ({
    source: "github-pages",
    data: file === "announcements-academic.json" ? [
      notice("pinned", "2026.10.01", { isPinned: true }),
      notice("important", "2026.10.02", { isImportant: true }),
      notice("latest", "2026.10.05"), notice("tie", "2026.10.05"),
    ] : file === "announcements-campus-life.json" ? [notice("campus", "2026.10.06", { category: "campus" })] : [],
  }));
  const { getAnnouncementPage, getAnnouncementSummary } = await import("./announcements");
  expect((await getAnnouncementPage({ category: "academic", limit: 2 })).items.map((item) => item.id)).toEqual(["pinned", "important"]);
  expect((await getAnnouncementPage({ category: "academic", page: 2, limit: 2 })).items.map((item) => item.id)).toEqual(["latest", "tie"]);
  const all = await getAnnouncementPage({ category: "all" });
  expect(all.items.map((item) => item.id)).toEqual(["campus", "latest", "tie", "important", "pinned"]);
  const sorts = vi.spyOn(Array.prototype, "sort");
  const dates = vi.spyOn(Date.prototype, "getTime");
  const nextPage = await getAnnouncementPage({ category: "all", page: 2, limit: 2 });
  const search = await getAnnouncementPage({ category: "academic", query: "latest" });
  const summary = await getAnnouncementSummary(3);
  const sortCalls = sorts.mock.calls.length;
  const dateCalls = dates.mock.calls.length;
  expect(nextPage.items.map((item) => item.id)).toEqual(["tie", "important"]);
  expect(search.items.map((item) => item.id)).toEqual(["latest"]);
  expect(summary.map((item) => item.id)).toEqual(["campus", "latest", "tie"]);
  expect(mocks.read).toHaveBeenCalledTimes(5);
  expect(sortCalls).toBe(0);
  expect(dateCalls).toBe(0);
});

it("invalidates merged ordering when source caches expire and does not truncate detail content", async () => {
  mocks.read.mockImplementation(async (file: string) => ({ source: "github-pages", data: file === "announcements-academic.json" ? [notice("old", "2026.10.01", { content: "가".repeat(400) })] : [] }));
  const { getAnnouncementPage, getAnnouncementById, getAnnouncementSummary } = await import("./announcements");
  expect((await getAnnouncementPage({})).items.map((item) => item.id)).toEqual(["old"]);
  expect((await getAnnouncementSummary())[0].content).toHaveLength(240);
  expect((await getAnnouncementById("academic", "old"))?.content).toHaveLength(400);
  mocks.read.mockImplementation(async (file: string) => ({ source: "github-pages", data: file === "announcements-campus-life.json" ? [notice("new", "2026.10.06", { category: "campus" })] : [] }));
  vi.advanceTimersByTime(60_000);
  const page = await getAnnouncementPage({});
  expect(page.items.map((item) => item.id)).toEqual(["new"]);
  expect(page.total).toBe(1);
  expect(mocks.read).toHaveBeenCalledTimes(10);
});

it("keeps source order for equal global dates while prioritizing pinned notices in a category", async () => {
  mocks.read.mockImplementation(async (file: string) => ({
    source: "github-pages",
    data: file === "announcements-academic.json" ? [
      notice("ordinary", "2026.10.05"),
      notice("important", "2026.10.05", { isImportant: true }),
      notice("pinned", "2026.10.05", { isPinned: true }),
    ] : file === "announcements-campus-life.json" ? [notice("campus", "2026.10.05", { category: "campus", isPinned: true })] : [],
  }));
  const { getAnnouncementPage, getAnnouncementSummary } = await import("./announcements");
  const expected = ["ordinary", "important", "pinned", "campus"];
  expect((await getAnnouncementPage({})).items.map((item) => item.id)).toEqual(expected);
  expect((await getAnnouncementSummary()).map((item) => item.id)).toEqual(expected);
  expect((await getAnnouncementPage({ category: "academic" })).items.map((item) => item.id)).toEqual(["pinned", "important", "ordinary"]);
});

it("lists every resolvable sitemap item without pagination or AI enrichment", async () => {
  const academic = Array.from({ length: 110 }, (_, index) => notice(`notice-${index}`, "2026.10.05"));
  mocks.read.mockImplementation(async (file: string) => ({
    source: "github-pages",
    data: file === "announcements-academic.json"
      ? [...academic, notice("wrong-source", "2026.10.05", { category: "sw" })]
      : file === "announcements-sw.json"
        ? [notice("sw-notice", "2026.10.05", { category: "sw" })]
        : [],
  }));
  const { getAnnouncementSitemapItems } = await import("./announcements");
  const items = await getAnnouncementSitemapItems();
  expect(items).toHaveLength(111);
  expect(items).toContainEqual({ category: "academic", id: "notice-109" });
  expect(items).toContainEqual({ category: "sw", id: "sw-notice" });
  expect(items.some((item) => item.id === "wrong-source")).toBe(false);
  expect(mocks.attach).not.toHaveBeenCalled();
  expect(mocks.read).toHaveBeenCalledTimes(5);
});

it("refreshes sitemap items from published data after the source cache expires", async () => {
  mocks.read.mockImplementation(async (file: string) => ({
    source: "bundled-fallback",
    data: file === "announcements-academic.json" ? [notice("old", "2026.10.01")] : [],
  }));
  const { getAnnouncementSitemapItems } = await import("./announcements");
  expect(await getAnnouncementSitemapItems()).toEqual([{ category: "academic", id: "old" }]);
  mocks.read.mockImplementation(async (file: string) => ({
    source: "github-pages",
    data: file === "announcements-campus-life.json" ? [notice("new", "2026.10.05", { category: "campus" })] : [],
  }));
  vi.advanceTimersByTime(60_000);
  expect(await getAnnouncementSitemapItems()).toEqual([{ category: "campus", id: "new" }]);
});
