// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { getCompetitionPage } from "@/lib/server/competitions";
import { GET } from "./route";

vi.mock("@/lib/server/competitions", () => ({ getCompetitionPage: vi.fn() }));
const page = { items: [], total: 0, page: 1, limit: 10, totalPages: 1 };

afterEach(() => vi.useRealTimers());

it("never caches a list beyond the nearest deadline or serves a stale copy after expiry", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-01T17:59:57.500+09:00"));
  const nextStatusChangeAt = Date.parse("2026-12-01T18:00:00+09:00");
  vi.mocked(getCompetitionPage).mockResolvedValue({ ...page, nextStatusChangeAt });
  const request = new NextRequest("http://localhost/api/competitions?source=department&page=1");
  const before = await GET(request);
  expect(before.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=2, must-revalidate");
  expect(await before.json()).toEqual({ ...page, nextStatusChangeAt });

  vi.setSystemTime(new Date("2026-12-01T17:59:59.500+09:00"));
  expect((await GET(request)).headers.get("cache-control")).toBe("no-store");

  vi.mocked(getCompetitionPage).mockResolvedValue(page);
  expect((await GET(request)).headers.get("cache-control")).toBe("public, max-age=0, s-maxage=300, must-revalidate");
  expect((await GET(new NextRequest("http://localhost/api/competitions?query=test"))).headers.get("cache-control")).toBe("no-store");
});
