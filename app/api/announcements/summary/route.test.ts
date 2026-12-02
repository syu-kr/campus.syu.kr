// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "./route";

const readers = vi.hoisted(() => ({ legacy: vi.fn(), withSources: vi.fn() }));
vi.mock("@/lib/server/announcements", () => ({
  getAnnouncementSummary: readers.legacy,
  getAnnouncementSummaryWithSources: readers.withSources,
}));

const url = "https://example.test/api/announcements/summary";
const items = [{ id: "notice" }];
const sources = [{ category: "uisp", status: "stale", lastSuccessAt: "2026-12-02T00:00:00Z" }];

beforeEach(() => {
  readers.legacy.mockReset().mockResolvedValue(items);
  readers.withSources.mockReset().mockResolvedValue({ items, sources });
});

it("retains the default array and adds source status to opt-in responses", async () => {
  expect(await (await GET(new Request(url))).json()).toEqual(items);
  const response = await GET(new Request(`${url}?includeSources=1`));
  expect(await response.json()).toEqual({ items, sources });
  expect(readers.legacy).toHaveBeenCalledExactlyOnceWith(12);
  expect(readers.withSources).toHaveBeenCalledExactlyOnceWith(12);
});

it("does not cache a failed opt-in request as a successful empty collection", async () => {
  readers.legacy.mockRejectedValue(new Error("unavailable"));
  readers.withSources.mockRejectedValue(new Error("unavailable"));
  const legacy = await GET(new Request(url));
  expect(legacy.status).toBe(200);
  expect(await legacy.json()).toEqual([]);
  const response = await GET(new Request(`${url}?includeSources=1`));
  expect(response.status).toBe(503);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({ items: [], sources: [] });
});
