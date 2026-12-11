import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("lecture timetable route", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-14T00:00:00Z"));
    process.env.LECTURE_TIMETABLE_URL = "https://example.com/lectures";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    delete process.env.LECTURE_TIMETABLE_URL;
  });

  it("serves the last successful dataset when refresh fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ 과목명: "테스트 강의" }]), {
          headers: { "content-type": "application/json" },
        }),
      )
      .mockRejectedValueOnce(new Error("upstream unavailable"));
    vi.stubGlobal("fetch", fetchMock);
    const { GET } = await import("./route");

    expect((await (await GET()).json()).stale).toBeUndefined();
    vi.advanceTimersByTime(7 * 60 * 60 * 1000);

    const staleResponse = await GET();
    expect(staleResponse.headers.get("Cache-Control")).toContain("max-age=0,");
    const stale = await staleResponse.json();
    expect(stale.success).toBe(true);
    expect(stale.stale).toBe(true);
    expect(stale.data.courses).toHaveLength(1);
  });

  it("briefly caches successful browser responses while keeping the shared cache and upstream reuse", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ 과목명: "테스트 강의" }]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { GET } = await import("./route");
    for (const response of [await GET(), await GET()]) {
      expect(response.headers.get("Cache-Control")).toBe(
        "public, max-age=60, s-maxage=21600, stale-while-revalidate=3600",
      );
      expect((await response.json()).data.courses).toHaveLength(1);
    }
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("keeps zero periods in upstream lecture times and rejects malformed slots", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json([{
        과목명: "교시 검증 강의",
        수업시간: "월0,화0~2,수2~0,목0.5,금-1,토~0,일15~16,월4294967296,금29,토3~4294967296,화28",
      }])),
    );
    const { GET } = await import("./route");

    const { data } = await (await GET()).json();
    expect(data.courses[0].classTime).toContain("월4294967296");
    expect(data.courses[0].timeSlots).toEqual([
      { day: "월", startPeriod: 0, endPeriod: 0 },
      { day: "화", startPeriod: 0, endPeriod: 2 },
      { day: "수", startPeriod: 0, endPeriod: 2 },
      { day: "일", startPeriod: 15, endPeriod: 16 },
      { day: "화", startPeriod: 28, endPeriod: 28 },
    ]);
  });

  it("rejects an oversized upstream response before reading it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("{}", {
          headers: {
            "content-type": "application/json",
            "content-length": String(9 * 1024 * 1024),
          },
        }),
      ),
    );
    const { GET } = await import("./route");

    const response = await GET();
    expect(response.status).toBe(500);
    expect((await response.json()).success).toBe(false);
  });
});
