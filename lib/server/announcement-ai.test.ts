// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Announcement, AnnouncementAiSummary } from "@/types";
import { DAILY_CRAWL_DATA_FILES } from "../crawl-data-contract";
import type { ActivePublicData } from "./public-data-storage";

const mocks = vi.hoisted(() => ({ snapshot: vi.fn(), metadata: vi.fn(), firebase: vi.fn() }));
vi.mock("./public-data-storage", () => ({ readFirebasePublicData: mocks.firebase }));
vi.mock("./crawl-data", () => ({
  readDailyCrawlDataSnapshot: mocks.snapshot,
  readDailyCrawlDataJson: mocks.metadata,
}));

const announcement: Announcement = {
  id: "notice-1", category: "academic", title: "장학 안내", date: "2026.10.20",
  author: "학생처", content: "가".repeat(400), views: 0, isImportant: false,
  url: "https://www.syu.ac.kr/notice/1?utm_source=test#content",
};
const aiSummary: AnnouncementAiSummary = {
  summary: "장학 신청 안내", target: "재학생", deadline: "2026.10.31",
  requiredAction: "신청", keywords: ["장학"], importance: "normal", confidence: "high",
  generatedAt: "2026-10-20T00:00:00Z", sourceHash: "bb85bdce1ca48ec1",
};
const metadata = { version: 1, generatedAt: aiSummary.generatedAt, items: { "academic:notice-1": aiSummary } };

function snapshot(data: Announcement[]) {
  return { source: "github-pages", data };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-20T00:00:00Z"));
  mocks.snapshot.mockReset().mockImplementation(async (file: string) =>
    snapshot(file === "announcements-academic.json" ? [announcement] : []));
  mocks.metadata.mockReset().mockResolvedValue(metadata);
  mocks.firebase.mockReset();
});

it("builds the shared home result from one exact snapshot without old process caches or stale AI matches", async () => {
  const { getAnnouncementSummary } = await import("./announcements");
  expect((await getAnnouncementSummary())[0].aiSummary).toEqual(aiSummary);
  const active = { manifest: { version: "new-snapshot", files: Object.fromEntries(DAILY_CRAWL_DATA_FILES.map(file => [file, { path: file, sha256: "a".repeat(64), size: 1 }])) }, revision: 2 } as ActivePublicData;
  const changed = { ...announcement, content: "새 공지 원문".repeat(100) };
  mocks.firebase.mockImplementation(async (file: string) => ({ data: file === "announcement-ai-metadata.json" ? metadata : file === "announcements-academic.json" ? [changed] : [], manifest: active.manifest }));
  const result = await getAnnouncementSummary(12, active);
  expect(result[0].content).toBe(changed.content.slice(0, 240));
  expect(result[0].aiSummary).toBeUndefined();
  expect(mocks.firebase.mock.calls.every(([, snapshot]) => snapshot === active)).toBe(true);
  expect(mocks.firebase.mock.calls.filter(([file]) => file !== "announcement-ai-metadata.json")).toHaveLength(5);
  expect(mocks.snapshot).toHaveBeenCalledTimes(5);
});

it("does not let metadata failure become a successful immutable home cache result", async () => {
  const active = { manifest: { version: "new-snapshot", files: Object.fromEntries(DAILY_CRAWL_DATA_FILES.map(file => [file, { path: file, sha256: "a".repeat(64), size: 1 }])) }, revision: 2 } as ActivePublicData;
  mocks.firebase.mockImplementation(async (file: string) => {
    if (file === "announcement-ai-metadata.json") throw new Error("metadata unavailable");
    return { data: file === "announcements-academic.json" ? [announcement] : [], manifest: active.manifest };
  });
  const { getAnnouncementSummary } = await import("./announcements");
  await expect(getAnnouncementSummary(12, active)).rejects.toThrow("metadata unavailable");
  mocks.firebase.mockImplementation(async (file: string) => ({ data: file === "announcement-ai-metadata.json" ? metadata : file === "announcements-academic.json" ? [announcement] : [], manifest: active.manifest }));
  expect((await getAnnouncementSummary(12, active))[0].aiSummary).toEqual(aiSummary);
});

it("uses bundled UISP notices with an older pinned snapshot while keeping existing sources pinned", async () => {
  const active = { manifest: { version: "before-uisp", files: Object.fromEntries(DAILY_CRAWL_DATA_FILES.filter(file => file !== "announcements-uisp.json").map(file => [file, { path: file, sha256: "a".repeat(64), size: 1 }])) }, revision: 1 } as ActivePublicData;
  const uisp: Announcement = { ...announcement, id: "uisp-744", category: "uisp", title: "대학혁신지원사업단 안내", url: undefined };
  mocks.firebase.mockImplementation(async (file: string) => ({ data: file === "announcement-ai-metadata.json" ? metadata : file === "announcements-academic.json" ? [announcement] : [], manifest: active.manifest }));
  mocks.snapshot.mockImplementation(async (file: string) => {
    expect(file).toBe("announcements-uisp.json");
    return { source: "bundled-fallback", data: [uisp] };
  });
  const { getAnnouncementSummary } = await import("./announcements");
  expect((await getAnnouncementSummary(12, active)).map(item => item.id)).toEqual([announcement.id, uisp.id]);
  expect(mocks.snapshot).toHaveBeenCalledOnce();
  expect(mocks.firebase.mock.calls.every(([, pinned]) => pinned === active)).toBe(true);
});
afterEach(() => { vi.useRealTimers(); });

it("starts summary metadata on the first nonempty source before slower sources and keeps full-body matching", async () => {
  const academic = deferred<ReturnType<typeof snapshot>>();
  const campus = deferred<ReturnType<typeof snapshot>>();
  const pendingMetadata = deferred<typeof metadata>();
  mocks.snapshot.mockImplementation((file: string) => file === "announcements-academic.json"
    ? academic.promise : file === "announcements-campus-life.json" ? campus.promise : Promise.resolve(snapshot([])));
  mocks.metadata.mockReturnValue(pendingMetadata.promise);
  const { getAnnouncementSummary } = await import("./announcements");
  let settled = false;
  const pending = getAnnouncementSummary(12).then((items) => { settled = true; return items; });
  expect(mocks.snapshot).toHaveBeenCalledTimes(5);
  expect(mocks.metadata).not.toHaveBeenCalled();

  academic.resolve(snapshot([announcement]));
  await vi.waitFor(() => expect(mocks.metadata).toHaveBeenCalledTimes(1));
  expect(mocks.metadata).toHaveBeenCalledWith("announcement-ai-metadata.json");
  expect(settled).toBe(false);
  pendingMetadata.resolve(metadata);
  campus.resolve(snapshot([{
    ...announcement, id: "campus", category: "campus", date: "2026.10.19",
    url: "https://www.syu.ac.kr/notice/2",
  }]));

  const items = await pending;
  expect(items.map((item) => item.id)).toEqual(["notice-1", "campus"]);
  expect(items[0]).toEqual({ ...announcement, content: "가".repeat(240), aiSummary });
  expect(mocks.metadata).toHaveBeenCalledTimes(1);
  const { attachAnnouncementAiSummaries } = await import("./announcement-ai");
  expect((await attachAnnouncementAiSummaries([{ ...announcement, content: "가".repeat(240) }]))[0].aiSummary).toBeUndefined();
});

it("does not fetch metadata for an empty summary, page or missing detail", async () => {
  mocks.snapshot.mockResolvedValue(snapshot([]));
  const { getAnnouncementSummary, getAnnouncementPage, getAnnouncementById } = await import("./announcements");
  expect(await getAnnouncementSummary(12)).toEqual([]);
  expect((await getAnnouncementPage({})).items).toEqual([]);
  expect(await getAnnouncementById("academic", "missing")).toBeNull();
  expect(mocks.metadata).not.toHaveBeenCalled();
});

it.each([0, 0.5])("does not preload metadata when summary limit %s yields no items", async (limit) => {
  const { getAnnouncementSummary } = await import("./announcements");
  expect(await getAnnouncementSummary(limit)).toEqual([]);
  expect(mocks.metadata).not.toHaveBeenCalled();
});

it("shares in-flight metadata between preload and attachment and retains the 60-second cache", async () => {
  const pendingMetadata = deferred<typeof metadata>();
  mocks.metadata.mockReturnValueOnce(pendingMetadata.promise);
  const { preloadAnnouncementAiMetadata, attachAnnouncementAiSummaries } = await import("./announcement-ai");
  preloadAnnouncementAiMetadata();
  const pending = attachAnnouncementAiSummaries([announcement]);
  expect(mocks.metadata).toHaveBeenCalledTimes(1);
  pendingMetadata.resolve(metadata);
  expect((await pending)[0].aiSummary).toEqual(aiSummary);
  vi.advanceTimersByTime(59_999);
  await attachAnnouncementAiSummaries([announcement]);
  expect(mocks.metadata).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1);
  preloadAnnouncementAiMetadata();
  expect((await attachAnnouncementAiSummaries([announcement]))[0].aiSummary).toEqual(aiSummary);
  expect(mocks.metadata).toHaveBeenCalledTimes(2);
});

it("keeps metadata failures optional and caches null until the existing TTL expires", async () => {
  const error = new Error("metadata unavailable");
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.metadata.mockRejectedValueOnce(error);
  const { preloadAnnouncementAiMetadata, attachAnnouncementAiSummaries } = await import("./announcement-ai");
  const items = [announcement];
  preloadAnnouncementAiMetadata();
  expect(await attachAnnouncementAiSummaries(items)).toBe(items);
  expect(logged).toHaveBeenCalledWith("Failed to read announcement AI metadata:", error);
  vi.advanceTimersByTime(59_999);
  expect(await attachAnnouncementAiSummaries(items)).toBe(items);
  expect(mocks.metadata).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1);
  expect((await attachAnnouncementAiSummaries(items))[0].aiSummary).toEqual(aiSummary);
  expect(mocks.metadata).toHaveBeenCalledTimes(2);
});

it.each([null, { version: 2, items: {} }, { version: 1, items: null }])("keeps invalid metadata optional after preload: %j", async (value) => {
  mocks.metadata.mockResolvedValue(value);
  const { preloadAnnouncementAiMetadata, attachAnnouncementAiSummaries } = await import("./announcement-ai");
  const items = [announcement];
  preloadAnnouncementAiMetadata();
  expect(await attachAnnouncementAiSummaries(items)).toBe(items);
  expect(mocks.metadata).toHaveBeenCalledTimes(1);
});
