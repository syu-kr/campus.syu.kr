import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ notices: vi.fn(), announcements: vi.fn() }));
vi.mock("@/lib/serviceNotices", () => ({ getAllServiceNotices: mocks.notices }));
vi.mock("@/lib/server/announcements", () => ({ getSearchableAnnouncementSitemapItems: mocks.announcements }));

import { AnnouncementSourceUnavailable } from "@/lib/server/announcement-unavailable";
import sitemap from "./sitemap.xml/entries";
import { GET } from "./sitemap.xml/route";

beforeEach(() => {
  mocks.notices.mockResolvedValue([{ slug: "017-roommate-board", date: "2026-10-01" }]);
  mocks.announcements.mockResolvedValue([
    { category: "academic", id: "notice-1" },
    { category: "sw", id: "sw-1" },
  ]);
});

it("discovers localized announcement details with matching language alternates and no invented modification date", async () => {
  const entries = await sitemap();
  const path = "/announcements/academic/notice-1";
  const ko = `https://campus.syu.kr${path}`;
  const en = `https://campus.syu.kr/en${path}`;
  expect(entries.find((entry) => entry.url === ko)).toMatchObject({
    alternates: { languages: { ko, en, "x-default": ko } },
  });
  expect(entries.find((entry) => entry.url === en)?.alternates?.languages).toEqual({ ko, en, "x-default": ko });
  expect(entries.find((entry) => entry.url === ko)?.lastModified).toBeUndefined();
  expect(entries.some((entry) => entry.url.endsWith("/announcements/sw/sw-1"))).toBe(true);
});

it("preserves public routes while excluding private, API, submission and meeting-room URLs", async () => {
  const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
  expect(urls).toContain("/campus/cafeteria");
  expect(urls).toContain("/en/campus/cafeteria");
  expect(urls).toContain("/campus/map/walk");
  expect(urls).toContain("/en/campus/map/walk");
  expect(urls).toContain("/campus/chapel-seats");
  expect(urls).toContain("/en/campus/chapel-seats");
  expect(urls).toContain("/service/notices/017-roommate-board");
  expect(urls).toContain("/en/service/notices/017-roommate-board");
  expect(urls.some((url) => /\/(?:api|admin)(?:\/|$)|\/campus\/roommates(?:\/|$)|\/campus-tips\/suggest|\/more\/meet\//.test(url))).toBe(false);
});

it("uses the latest public detail inventory when a new sitemap is requested", async () => {
  await sitemap();
  mocks.announcements.mockResolvedValue([{ category: "campus", id: "new" }]);
  const urls = (await sitemap()).map((entry) => entry.url);
  expect(urls).toContain("https://campus.syu.kr/announcements/campus/new");
  expect(urls).not.toContain("https://campus.syu.kr/announcements/sw/sw-1");
});

it("uses a managed notice publication timestamp rather than its saved draft time", async () => {
  mocks.notices.mockResolvedValue([{ slug: "managed", date: "2026-10-01", modifiedAt: "2026-10-26T09:00:00Z" }]);
  const entries = (await sitemap()).filter(entry => entry.url.endsWith("/service/notices/managed"));
  expect(entries).toHaveLength(2);expect(entries.every(entry => entry.lastModified === "2026-10-26T09:00:00Z")).toBe(true);
});

it("keeps the inspected untranslated pilot in Korean and preserves other English routes", async () => {
  mocks.announcements.mockResolvedValue([
    { category: "academic", id: "academic-cfdac08f4cac" },
    { category: "academic", id: "academic-b29cdbe14033" },
  ]);
  const entries = await sitemap();
  const pilot = "/announcements/academic/academic-cfdac08f4cac";
  expect(entries.find(entry => new URL(entry.url).pathname === pilot)?.alternates).toBeUndefined();
  expect(entries.some(entry => new URL(entry.url).pathname === "/en" + pilot)).toBe(false);
  expect(entries.some(entry => new URL(entry.url).pathname === "/en/announcements/academic/academic-b29cdbe14033")).toBe(true);
});

it("serves complete escaped XML with language alternates and publication dates", async () => {
  mocks.notices.mockResolvedValue([{ slug: "a&b", date: "2026-10-01" }]);
  const response = await GET();
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toContain("application/xml");
  const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
  expect(xml.querySelector("parsererror")).toBeNull();
  expect(xml.querySelectorAll("loc")).toHaveLength((await sitemap()).length);
  const notice = Array.from(xml.querySelectorAll("url")).find(entry =>
    entry.querySelector("loc")?.textContent === "https://campus.syu.kr/service/notices/a&b");
  expect(notice?.querySelector("lastmod")?.textContent).toBe("2026-10-01");
  expect(notice?.querySelector('[hreflang="en"]')?.getAttribute("href")).toBe("https://campus.syu.kr/en/service/notices/a&b");
});

it("asks crawlers to retry instead of publishing a partial inventory", async () => {
  mocks.announcements.mockRejectedValueOnce(new AnnouncementSourceUnavailable());
  const response = await GET();
  expect(response.status).toBe(503);
  expect(response.headers.get("Retry-After")).toBe("300");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.text()).toBe("");
  expect((await GET()).status).toBe(200);
});
