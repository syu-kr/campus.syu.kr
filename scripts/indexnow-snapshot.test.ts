// @vitest-environment node
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { buildIndexNowSnapshot, changedIndexNowUrls, type SnapshotFile } from "./indexnow-snapshot";
import { assertIndexNowUrl } from "./indexnow-submit";
import type { AnnouncementCategory } from "../types";

const origin = "https://campus.syu.kr";
const notice = { id: "academic-abc", category: "academic", title: "등록 안내", date: "2026.10.15", author: "학교", content: "등록 내용", url: "https://www.syu.ac.kr/notice", views: 1, isPinned: false, isImportant: false };
function files(): Record<string, SnapshotFile> {
  return Object.fromEntries([
    ["announcements-academic.json", [notice]], ["announcements-campus-life.json", []],
    ["announcements-scholarship.json", []], ["announcements-sw.json", []], ["announcements-uisp.json", []],
    ["announcements-events.json", []], ["announcements-departments.json", []],
    ["announcement-ai-metadata.json", { items: {} }],
    ["cafeteria-menu.json", { menus: [{ date: "2026-10-15", meals: { lunch: ["밥"] } }], lastUpdated: "2026-10-15T01:00:00Z" }],
    ["public-holidays.json", { holidays: [], years: [2026], lastSuccessAt: "2026-10-15T01:00:00Z" }],
  ].map(([name, data]) => [`public/data/${name}`, { hash: "fixture", data }]));
}

describe("IndexNow content snapshots", () => {
  it("retains the inspected Korean-only alternate without submitting it independently", () => {
    const input = files();
    input["public/data/announcements-academic.json"].data = [{ ...notice, id: "academic-cfdac08f4cac" }];
    const path = "/announcements/academic/academic-cfdac08f4cac";
    const retained: Record<string, string> = {};
    const fingerprints = buildIndexNowSnapshot(input, retained);
    expect(fingerprints[origin + path]).toBeDefined();
    expect(fingerprints[origin + "/en" + path]).toBeUndefined();
    expect(retained[origin + "/en" + path]).toBe(origin + path);
  });

  it("retires exact duplicates and empty archive records without pretending they were deleted", () => {
    const input = files();
    input["public/data/announcements-scholarship.json"].data = [
      { ...notice, category: "scholarship", id: "alias" },
      { ...notice, category: "scholarship", id: "thin", url: "https://www.syu.ac.kr/archive", content: "" },
    ];
    const retained: Record<string, string> = {};
    const fingerprints = buildIndexNowSnapshot(input, retained);
    expect(fingerprints[origin + "/announcements/academic/academic-abc"]).toBeDefined();
    expect(fingerprints[origin + "/announcements/scholarship/alias"]).toBeUndefined();
    expect(retained[origin + "/announcements/scholarship/alias"]).toBe(origin + "/announcements/academic/academic-abc");
    expect(retained[origin + "/en/announcements/scholarship/thin"]).toBe(origin + "/en/announcements/scholarship/thin");
  });

  it("does not fingerprint the unrelated public-data API on announcement details", () => {
    const before = files(), after = files();
    before["app/api/public-data/[fileName]/route.ts"] = { hash: "before" };
    after["app/api/public-data/[fileName]/route.ts"] = { hash: "after" };
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).not.toContain(origin + "/announcements/academic/academic-abc");
  });

  it("keeps every generated public URL compatible with the submission allowlist", () => {
    const input = files();
    const sources = {
      academic: "announcements-academic.json", campus: "announcements-campus-life.json",
      scholarship: "announcements-scholarship.json", sw: "announcements-sw.json",
      uisp: "announcements-uisp.json",
    } satisfies Record<AnnouncementCategory, string>;
    for (const [category, file] of Object.entries(sources)) {
      input[`public/data/${file}`].data = [{ ...notice, category, id: `${category}-100`, url: notice.url + "/" + category }];
    }
    input["public/service-notices/001-test.md"] = { hash: "notice" };
    const snapshot = buildIndexNowSnapshot(input);
    for (const category of Object.keys(sources)) {
      expect(snapshot[`${origin}/announcements/${category}/${category}-100`]).toBeDefined();
      expect(snapshot[`${origin}/en/announcements/${category}/${category}-100`]).toBeDefined();
    }
    expect(() => Object.keys(snapshot).forEach(assertIndexNowUrl)).not.toThrow();
  });

  it("tracks Manna meals for cafeteria and home without notifying for update timestamps", () => {
    const before = files(), after = files();
    const menu = { updatedAt: "2026-10-19T00:00:00Z", weekStart: "2026-10-19", days: [{ date: "2026-10-19", lunch: ["rice"] }] };
    before["public/cafeteria/student-restaurant-1.json"] = { hash: "old", data: menu };
    after["public/cafeteria/student-restaurant-1.json"] = { hash: "new", data: { ...menu, days: [{ date: "2026-10-19", lunch: ["noodles"] }] } };
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toEqual([`${origin}/`, `${origin}/campus/cafeteria`, `${origin}/en`, `${origin}/en/campus/cafeteria`]);
    after["public/cafeteria/student-restaurant-1.json"].data = { ...menu, updatedAt: "2026-10-20T00:00:00Z" };
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toEqual([]);
  });
  it("tracks a repository notice parser change for home and service notices", () => {
    const before = files(), after = files();
    before["lib/service-notice-repository.ts"] = { hash: "before" };
    after["lib/service-notice-repository.ts"] = { hash: "after" };
    const changed = changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after));
    expect(changed).toContain(`${origin}/`);
    expect(changed).toContain(`${origin}/service/notices`);
    expect(changed).toContain(`${origin}/en/service/notices`);
    expect(changed).not.toContain(`${origin}/academic/graduation`);
  });
  it.each(["object keys", "source paths"])("preserves production fingerprints across host locales for mixed-language %s", (target) => {
    const input = files();
    if (target === "object keys") {
      input["public/data/graduation-requirements-2026.json"] = { hash: "fixture", data: {
        aliases: { cf_business: "경영학과", ff_datacloud: "데이터클라우드공학과", 데이터클라우드공학과: "컴퓨터공학부", 빅데이터클라우드공학과: "컴퓨터공학부", 자유전공학부: "자유전공" },
      } };
    } else {
      input["app/components/English.tsx"] = { hash: "english" };
      input["app/components/한글.tsx"] = { hash: "korean" };
    }
    const compare = String.prototype.localeCompare;
    const snapshots = ["en-US", "ko-KR"].map((hostLocale) => {
      const spy = vi.spyOn(String.prototype, "localeCompare").mockImplementation(function (
        this: string, other: string, locales?: Intl.LocalesArgument, options?: Intl.CollatorOptions,
      ) { return compare.call(this, other, locales ?? hostLocale, options); });
      try { return buildIndexNowSnapshot(input); }
      finally { spy.mockRestore(); }
    });
    expect(snapshots[1]).toEqual(snapshots[0]);
    expect(changedIndexNowUrls(snapshots[0], snapshots[1])).toEqual([]);
  });

  it("adds only valid public bilingual routes and detects a removed notice", () => {
    const before = files();
    before["public/service-notices/001-test.md"] = { hash: "notice" };
    const old = buildIndexNowSnapshot(before);
    expect(old[`${origin}/announcements/academic/academic-abc`]).toBeDefined();
    expect(old[`${origin}/en/announcements/academic/academic-abc`]).toBeDefined();
    expect(old[`${origin}/service/notices/001-test`]).toBeDefined();
    expect(old[`${origin}/en`]).toBeDefined();
    expect(Object.keys(old).some((url) => /\/api\/|\/admin|roommate|\/data\//.test(url))).toBe(false);
    const after = files();
    after["public/data/announcements-academic.json"].data = [];
    const changes = changedIndexNowUrls(old, buildIndexNowSnapshot(after));
    expect(changes).toContain(`${origin}/announcements/academic/academic-abc`);
    expect(changes).toContain(`${origin}/en/service/notices/001-test`);
    expect(changes).not.toContain(`${origin}/campus/cafeteria`);
  });

  it("does not notify on timestamps, views, test code, workflows, or key changes alone", () => {
    const before = files();
    const after = structuredClone(before);
    after["public/data/announcements-academic.json"].data = [{ ...notice, views: 999 }];
    after["public/data/cafeteria-menu.json"].data = { ...(after["public/data/cafeteria-menu.json"].data as object), lastUpdated: "later" };
    after["public/data/public-holidays.json"].data = { holidays: [], years: [2026], lastSuccessAt: "later" };
    after["app/components/Card.test.tsx"] = { hash: "changed" };
    after[".github/workflows/indexnow.yml"] = { hash: "changed" };
    after["public/indexnow-key.txt"] = { hash: "changed" };
    after["public/indexnow-deployment.json"] = { hash: "changed" };
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toEqual([]);
  });

  it("notifies cafeteria and home when menu content changes and keeps unrelated pages stable", () => {
    const before = files(), after = files();
    after["public/data/cafeteria-menu.json"].data = { menus: [{ date: "2026-10-15", meals: { lunch: ["면"] } }] };
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toEqual([
      `${origin}/`, `${origin}/campus/cafeteria`, `${origin}/en`, `${origin}/en/campus/cafeteria`,
    ]);
  });

  it.each([
    ["cafeteria-menu.json", ["/", "/campus/cafeteria"]],
    ["public-holidays.json", ["/", "/academic/schedule", "/campus/bus-info"]],
  ] as const)("tracks source freshness changes only where %s changes the rendered answer", (file, routes) => {
    const before = files(), after = files();
    before[`public/data/${file}`].stale = false;
    after[`public/data/${file}`].stale = true;
    const expected = routes.flatMap((route) => [`${origin}${route}`, `${origin}${route === "/" ? "/en" : `/en${route}`}`]).sort();
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toEqual(expected);
    expect(changedIndexNowUrls(buildIndexNowSnapshot(after), buildIndexNowSnapshot(before))).toEqual(expected);
  });

  it("tracks matching AI content but ignores regenerated metadata and rejects stale AI source hashes", () => {
    const before = files(), after = files();
    const sourceHash = createHash("sha256").update([notice.category, notice.id, notice.title, notice.date, notice.author, notice.content, notice.url].join("\n")).digest("hex").slice(0, 16);
    const summary = { summary: "요약", sourceHash, generatedAt: "old", provider: "openai", promptVersion: "old", schemaVersion: 1, generationFingerprint: "old" };
    before["public/data/announcement-ai-metadata.json"].data = { items: { "academic:academic-abc": summary } };
    after["public/data/announcement-ai-metadata.json"].data = { items: { "academic:academic-abc": { ...summary, generatedAt: "new", provider: "supilot", promptVersion: "new", schemaVersion: 2, generationFingerprint: "new" } } };
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toEqual([]);
    after["public/data/announcement-ai-metadata.json"].data = { items: { "academic:academic-abc": { ...summary, summary: "바뀐 요약" } } };
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toContain(`${origin}/announcements/academic/academic-abc`);
    after["public/data/announcement-ai-metadata.json"].data = { items: { "academic:academic-abc": { ...summary, sourceHash: "invalid" } } };
    expect(buildIndexNowSnapshot(after)).toEqual(buildIndexNowSnapshot(files()));
  });

  it("does not turn mismatched categories or unsafe IDs into detail URLs", () => {
    const input = files();
    input["public/data/announcements-academic.json"].data = [{ ...notice, category: "campus" }, { ...notice, id: "../admin" }];
    expect(Object.keys(buildIndexNowSnapshot(input)).some((url) => /\/announcements\/academic\//.test(url))).toBe(false);
    input["public/data/announcements-academic.json"].data = undefined;
    expect(() => buildIndexNowSnapshot(input)).toThrow("Missing IndexNow source");
  });

  it("keeps scoped page changes scoped and includes shared UI changes", () => {
    const before = files(), after = files();
    before["app/features/academic/SchedulePageClient.tsx"] = { hash: "old" };
    after["app/features/academic/SchedulePageClient.tsx"] = { hash: "new" };
    const changed = changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after));
    expect(changed).toEqual([`${origin}/academic/schedule`, `${origin}/en/academic/schedule`]);
    after["app/components/SourceAttribution.tsx"] = { hash: "new" };
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toContain(`${origin}/campus/cafeteria`);
  });

  it.each(["proxy.ts", "lib/page-metadata.ts", "app/components/M3Select.tsx", "app/components/ui/select.tsx"])("tracks shared shell and metadata changes in %s for every public page", (file) => {
    const before = files(), after = files();
    before[file] = { hash: "old" }; after[file] = { hash: "new" };
    const baseline = buildIndexNowSnapshot(before);
    expect(changedIndexNowUrls(baseline, buildIndexNowSnapshot(after))).toEqual(Object.keys(baseline).sort());
  });

  it.each([
    ["app/features/academic/GraduationPageClient.tsx", ["/academic/graduation"]],
    ["app/features/academic/graduation-persistence.ts", ["/academic/graduation"]],
    ["lib/graduation.ts", ["/academic/graduation"]],
    ["app/features/academic/CompetitionsPageClient.tsx", ["/academic/competitions"]],
    ["lib/server/competitions.ts", ["/academic/competitions"]],
    ["lib/public-list-query.ts", ["/academic/competitions", "/campus/campus-tips", "/service/notices"]],
    ["lib/campus-tip-filters.ts", ["/campus/campus-tips"]],
    ["lib/use-list-search-navigation.ts", ["/academic/competitions", "/campus/campus-tips"]],
    ["lib/use-url-hash.ts", ["/academic/competitions", "/campus/campus-tips", "/service/notices"]],
    ["lib/phone.ts", ["/", "/campus/phone"]],
    ["lib/library.ts", ["/campus/library"]],
    ["lib/lecture-timetable-filter.ts", ["/academic/timetable"]],
    ["app/features/legal/LegalPageLayout.tsx", ["/privacy", "/terms"]],
    ["lib/kakao-maps-loader.ts", ["/campus/bus-info", "/campus/map"]],
    ["app/campus/map/walk/stops.ts", ["/campus/map", "/campus/map/walk"]],
    ["app/campus/map/walk/renderer.ts", ["/campus/map/walk"]],
    ["app/campus/map/components/FacilityPanel.tsx", ["/campus/map", "/campus/map/walk"]],
    ["app/campus/map/data/buildings.json", ["/campus/map", "/campus/map/walk"]],
    ["lib/chapel-seats/data.ts", ["/campus/chapel-seats"]],
    ["app/features/chapel-seats/ChapelSeatsPageClient.tsx", ["/campus/chapel-seats"]],
    ["app/features/cafeteria/CafeteriaMenuCards.tsx", ["/", "/campus/cafeteria"]],
  ] as const)("tracks actual page dependencies in %s without changing unrelated pages", (file, routes) => {
    const before = files(), after = files();
    before[file] = { hash: "old" }; after[file] = { hash: "new" };
    const expected = routes.flatMap((route) => [`${origin}${route}`, `${origin}${route === "/" ? "/en" : `/en${route}`}`]).sort();
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toEqual(expected);
  });

  it.each([
    ["lib/announcement-list-query.ts", ["/", "/announcements", "/academic/announcements", "/academic/scholarship", "/academic/sw-notices", "/academic/uisp-notices", "/campus/announcements", "/announcements/academic/academic-abc", "/service/notices", "/service/notices/001-test"]],
    ["lib/public-list-query.ts", ["/academic/competitions", "/campus/campus-tips", "/service/notices"]],
    ["lib/use-url-hash.ts", ["/academic/competitions", "/campus/campus-tips", "/service/notices"]],
    ["app/service/notices/ServiceNoticePagination.tsx", ["/service/notices"]],
    ["app/styles/m3/styles-service-notices-m3.css", ["/service/notices"]],
  ] as const)("tracks service notice pagination dependencies in %s without notifying unrelated details", (file, routes) => {
    const before = files(), after = files();
    before["public/service-notices/001-test.md"] = { hash: "notice" };
    after["public/service-notices/001-test.md"] = { hash: "notice" };
    before[file] = { hash: "old" }; after[file] = { hash: "new" };
    const expected = routes.flatMap((route) => [`${origin}${route}`, `${origin}${route === "/" ? "/en" : `/en${route}`}`]).sort();
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toEqual(expected);
  });

  it.each([
    "graduation-department-rules.json", "curriculum-course-selection-rules-2026.json",
    "curriculum-courses-2026-verified.json", "graduation-requirements-2026.json", "graduation-sources.json",
  ])("tracks the graduation data actually rendered from %s", (file) => {
    const before = files(), after = files();
    before[`public/data/${file}`] = { hash: "old", data: { title: "before" } };
    after[`public/data/${file}`] = { hash: "new", data: { title: "after" } };
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toEqual([
      `${origin}/academic/graduation`, `${origin}/en/academic/graduation`,
    ]);
  });

  it.each([
    "public/data/graduation-requirements-2025.json", "public/data/curriculum-course-selection-rules.json",
    "public/data/curriculum-course-verifications.json", "public/data/curriculum-courses-2025-audit.json",
    "public/data/curriculum-courses-2025-ocr.json", "public/data/curriculum-courses-2025-verified.json",
    "data-source/curriculum/curriculum-course-verifications.json",
    "data-source/curriculum/curriculum-courses-2025-audit.json",
    "data-source/curriculum/curriculum-courses-2025-ocr.json",
  ])("does not notify on unused reference data %s", (file) => {
    const before = files(), after = files();
    before[file] = { hash: "old", data: { title: "before" } };
    after[file] = { hash: "new", data: { title: "after" } };
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toEqual([]);
  });

  it("tracks the library calendar without notifying it for shuttle-only calendar edits", () => {
    const before = files(), after = files();
    const periods = { semesterPeriods: [{ startDate: "2026-09-01", endDate: "2026-12-20" }], specialPeriods: [] };
    before["public/data/shuttle-special-periods.json"] = { hash: "old", data: periods };
    after["public/data/shuttle-special-periods.json"] = { hash: "new", data: { ...periods, specialPeriods: [{ addedTimes: ["18:40"] }] } };
    let changed = changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after));
    expect(changed).not.toContain(`${origin}/campus/library`);
    after["public/data/shuttle-special-periods.json"].data = { ...periods, semesterPeriods: [{ startDate: "2026-09-01", endDate: "2026-12-21" }] };
    changed = changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after));
    expect(changed).not.toContain(`${origin}/campus/library`);
    expect(changed).not.toContain(`${origin}/en/campus/library`);
    before["app/campus/library/academic-terms.json"] = { hash: "old-calendar" };
    after["app/campus/library/academic-terms.json"] = { hash: "new-calendar" };
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).toEqual(expect.arrayContaining([
      `${origin}/campus/library`, `${origin}/en/campus/library`,
    ]));
  });

  it.each([
    ["announcements-events.json", "event"], ["announcements-departments.json", "department"],
    ["announcements-academic.json", "academic"], ["announcements-campus-life.json", "campus"],
    ["announcements-scholarship.json", "scholarship"],
  ])("tracks competition content from %s", (file, category) => {
    const before = files(), after = files();
    before[`public/data/${file}`].data = [{ ...notice, category, title: "공모전 모집" }];
    after[`public/data/${file}`].data = [{ ...notice, category, title: "공모전 모집 수정" }];
    const changed = changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after));
    expect(changed).toContain(`${origin}/academic/competitions`);
    expect(changed).toContain(`${origin}/en/academic/competitions`);
    expect(changed).not.toContain(`${origin}/campus/cafeteria`);
  });

  it("ignores non-competition changes but tracks matching AI text that makes a notice a competition", () => {
    const before = files(), after = files();
    after["public/data/announcements-academic.json"].data = [{ ...notice, title: "등록 안내 수정" }];
    expect(changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after))).not.toContain(`${origin}/academic/competitions`);
    after["public/data/announcements-academic.json"].data = [notice];
    const sourceHash = createHash("sha256").update([notice.category, notice.id, notice.title, notice.date, notice.author, notice.content, notice.url].join("\n")).digest("hex").slice(0, 16);
    after["public/data/announcement-ai-metadata.json"].data = { items: { "academic:academic-abc": { summary: "공모전 모집", sourceHash } } };
    const changed = changedIndexNowUrls(buildIndexNowSnapshot(before), buildIndexNowSnapshot(after));
    expect(changed).toContain(`${origin}/academic/competitions`);
    expect(changed).toContain(`${origin}/en/academic/competitions`);
  });
});
