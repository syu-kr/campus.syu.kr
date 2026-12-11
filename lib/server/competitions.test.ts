// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import fixtures from "../../tests/fixtures/competition-keywords.json";

const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  attach: vi.fn(async (items: unknown[]) => items),
}));
vi.mock("./crawl-data", () => ({ readDailyCrawlDataJson: mocks.read }));
vi.mock("./announcement-ai", () => ({ attachAnnouncementAiSummaries: mocks.attach }));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  mocks.attach.mockImplementation(async (items: unknown[]) => items);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

it("includes specific contests across spacing and language while excluding unrelated calls", async () => {
  mocks.read.mockResolvedValue(fixtures.map((fixture, index) => ({
    ...fixture, id: `fixture-${index}`, date: "2026.10.05", category: "campus",
  })));
  const { getCompetitionPage } = await import("./competitions");
  const page = await getCompetitionPage({ source: "department", status: "all", limit: 100 });
  expect(page.total).toBe(fixtures.filter((fixture) => fixture.kind !== null).length);
  for (const [index, fixture] of fixtures.entries()) {
    const item = page.items.find((item) => item.id === `fixture-${index}`);
    if (fixture.kind === null) {
      expect(item, fixture.title).toBeUndefined();
    } else {
      expect(item, fixture.title).toMatchObject({ competitionKind: fixture.kind });
    }
  }
});

it.each(["UTC", "Asia/Seoul", "America/Los_Angeles"])("closes a Korean deadline at midnight independently of server timezone %s", async (timezone) => {
  vi.stubEnv("TZ", timezone);
  vi.useFakeTimers();
  mocks.read.mockResolvedValue([{ id: "deadline", title: "테스트 공모전", date: "2026.10.05", category: "campus" }]);
  mocks.attach.mockImplementation(async (items: unknown[]) => items.map((item) => ({ ...item as object, aiSummary: { deadline: "2026.10.05" } })));
  vi.setSystemTime(new Date("2026-10-05T23:59:59.999+09:00"));
  const { getCompetitionPage } = await import("./competitions");
  expect((await getCompetitionPage({ source: "department", status: "all" })).items[0].competitionStatus).toBe("open");
  vi.setSystemTime(new Date("2026-10-06T00:00:00+09:00"));
  expect((await getCompetitionPage({ source: "department", status: "all" })).items[0].competitionStatus).toBe("closed");
  expect(mocks.read).toHaveBeenCalledTimes(1);
});

it("uses the Korean year for yearless deadlines at the New Year boundary and rejects invalid calendar dates", async () => {
  vi.stubEnv("TZ", "UTC"); vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-01T00:10:00+09:00"));
  mocks.read.mockResolvedValue([{ id: "deadline", title: "테스트 공모전", date: "2026.12.31", category: "campus" }]);
  mocks.attach.mockImplementation(async (items: unknown[]) => items.map((item) => ({ ...item as object, aiSummary: { deadline: "1.1" } })));
  let { getCompetitionPage } = await import("./competitions");
  expect((await getCompetitionPage({ source: "department", status: "all" })).items[0].competitionStatus).toBe("open");
  vi.resetModules();
  mocks.attach.mockImplementation(async (items: unknown[]) => items.map((item) => ({ ...item as object, aiSummary: { deadline: "2026.02.30" } })));
  ({ getCompetitionPage } = await import("./competitions"));
  expect((await getCompetitionPage({ source: "department", status: "all" })).items[0].competitionStatus).toBe("open");
});

it("matches competition content independently of the current time and excludes unrelated candidates", async () => {
  const { getCompetitionMatch, toCompetitionCandidate } = await import("./competitions");
  const candidate = toCompetitionCandidate({ title: "테스트 공모전", content: "2026.10.05 마감" }, "event", 0)!;
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-04T00:00:00Z"));
  const before = getCompetitionMatch(candidate);
  vi.setSystemTime(new Date("2027-01-01T00:00:00Z"));
  expect(getCompetitionMatch(candidate)).toEqual(before);
  expect(before).toContain("공모전");
  expect(getCompetitionMatch(toCompetitionCandidate({ title: "수상안전 공모전" }, "department", 0)!)).toEqual([]);
  expect(getCompetitionMatch(toCompetitionCandidate({ title: "학과 일반 안내" }, "department", 0)!)).toEqual([]);
  expect(mocks.read).not.toHaveBeenCalled();
  expect(mocks.attach).not.toHaveBeenCalled();
});

it("separates actual results from plans and passes precise closures through cached pages", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-01T17:59:59.999+09:00"));
  mocks.read.mockResolvedValue([
    { id: "range", title: "공모전 접수 안내", content: "결과 발표 일정은 추후 안내합니다." },
    { id: "hour", title: "공모전 공고", content: "접수 마감: 2026년 12월 1일(화) 오후 6시" },
    { id: "results", title: "공모전 수상작 발표" },
    { id: "future-results", title: "공모전 수상자 발표 일정" },
    { id: "planned-results", title: "공모전 결과 발표 12월 12일 예정" },
    { id: "cancelled", title: "[취소] 공모전 접수 안내" },
    { id: "unknown", title: "공모전 안내", content: "마감일은 추후 공지합니다." },
  ].map(item => ({ ...item, date: "2026.11.25", category: "campus" })));
  mocks.attach.mockImplementation(async items => (items as { id: string }[]).map(item => ({ ...item,
    aiSummary: { deadline: item.id === "hour" ? "2026.12.01" : ["range", "cancelled"].includes(item.id) ? "2026.11.25 ~ 2026.12.05" : "미정" },
  })));

  const { getCompetitionPage } = await import("./competitions");
  const before = await getCompetitionPage({ source: "department", status: "open", limit: 1 });
  expect(before).toMatchObject({ total: 5, totalPages: 5, nextStatusChangeAt: Date.parse("2026-12-01T18:00:00+09:00") });
  vi.setSystemTime(new Date("2026-12-01T18:00:00+09:00"));
  const after = await getCompetitionPage({ source: "department", status: "open" });
  expect(after.items.map(item => item.id).sort()).toEqual(["future-results", "planned-results", "range", "unknown"]);
  expect(after.items.find(item => item.id === "unknown")).toMatchObject({ deadlineUnconfirmed: true });
  expect(after.nextStatusChangeAt).toBe(Date.parse("2026-12-06T00:00:00+09:00"));
  expect((await getCompetitionPage({ source: "department", status: "result" })).items.map(item => item.id)).toEqual(["results"]);
  expect((await getCompetitionPage({ source: "department", status: "closed" })).items.map(item => item.id).sort()).toEqual(["cancelled", "hour"]);
  expect(mocks.read).toHaveBeenCalledTimes(1);
});

it.each([
  ["1차: 11.22 ~ 11.24 / 2차: 12.01 ~ 12.05 17:30, 결과 발표: 12.12", "2026-12-05T17:30:00+09:00"],
  ["12월 1일~5일 오후 5시 30분", "2026-12-05T17:30:00+09:00"],
  ["접수: 12.20 ~ 1.5(화) 오전 12시 / 서류 제출: 1.9", "2027-01-05T00:00:00+09:00"],
  ["12월 1일 24:00까지", "2026-12-02T00:00:00+09:00"],
  ["2026.12.01 12:00부터", null],
  ["2026.12.01 12:00 ~ 미정", null],
  ["2020년 10월 30일(금) - 참가 신청서 및 개요서 온라인 제출 마감", "2020-10-31T00:00:00+09:00"],
  ["2026.12.01 18:00 - 접수 마감", "2026-12-01T18:00:00+09:00"],
  ["2026.12.01 - 모집 종료일 미정", null],
  ["2026.12.01 - 결과 제출 마감", null],
  ["2026.12.01 25:15", null],
])("reads the application deadline %s", async (deadline, expected) => {
  const { getCompetitionDeadline } = await import("./competition-deadline");
  expect(getCompetitionDeadline({ title: "공모전", date: "2026.11.21", aiSummary: { deadline } }, Date.parse("2026-12-01T00:00:00+09:00")))
    .toBe(expected === null ? null : Date.parse(expected));
});

it("closes a past contest with an annotated application deadline and preserves an ambiguous announcement", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2020-10-30T23:59:59.999+09:00"));
  mocks.read.mockResolvedValue([
    { id: "observed", title: "제5회 삼육토론대회", date: "2020.09.16", category: "academic" },
    { id: "unclear", title: "공모전 안내", date: "2020.09.16", category: "academic" },
  ]);
  mocks.attach.mockImplementation(async items => (items as { id: string }[]).map(item => ({
    ...item,
    aiSummary: { deadline: item.id === "observed"
      ? "2020년 10월 30일(금) - 참가 신청서 및 개요서 온라인 제출 마감"
      : "2020.10.30 - 모집 종료일 미정" },
  })));

  const { getCompetitionPage } = await import("./competitions");
  const before = await getCompetitionPage({ source: "academic", status: "open" });
  expect(before.nextStatusChangeAt).toBe(Date.parse("2020-10-31T00:00:00+09:00"));
  expect(before.items.map(item => item.id).sort()).toEqual(["observed", "unclear"]);

  vi.setSystemTime(new Date("2020-10-31T00:00:00+09:00"));
  const open = await getCompetitionPage({ source: "academic", status: "open" });
  const closed = await getCompetitionPage({ source: "academic", status: "closed" });
  expect(open.items).toMatchObject([{ id: "unclear", deadlineUnconfirmed: true }]);
  expect(closed.items).toMatchObject([{ id: "observed", competitionStatus: "closed" }]);
  expect(mocks.read).toHaveBeenCalledOnce();
});

it.each([
  "접수: 11.25~12.05 18:00 서류 제출: 12.07, 행사 일정: 12.12",
  "지원 기간:\n11.25~12.05 18:00\n서류 제출: 12.07\n행사 일정: 12.12",
])("uses the source application period ahead of other deadlines or a date-only summary", async content => {
  const { getCompetitionDeadline } = await import("./competition-deadline");
  expect(getCompetitionDeadline({ title: "공모전 모집 안내", date: "2026.11.25", content, aiSummary: { deadline: "2026.12.05" } }, Date.parse("2026-12-01T00:00:00+09:00")))
    .toBe(Date.parse("2026-12-05T18:00:00+09:00"));
});
