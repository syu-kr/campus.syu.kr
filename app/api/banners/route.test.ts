import { beforeEach, expect, it, vi } from "vitest";
const { reader, groupedReader } = vi.hoisted(() => ({ reader: vi.fn(), groupedReader: vi.fn() }));
vi.mock("@/lib/server/public-managed-content", () => ({ readPublicBanners: reader, readPublicBannerPlacements: groupedReader }));
import { GET } from "./route";
beforeEach(() => {
  reader.mockReset().mockResolvedValue([]);
  groupedReader.mockReset().mockResolvedValue([]);
});

it.each(["home", "site-top", "popup"])("accepts placement %s and never browser-caches scheduled content", async placement => {
  const response = await GET(new Request(`https://campus.syu.kr/api/banners?placement=${placement}`));
  expect(reader).toHaveBeenCalledWith(placement);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({ banners: [] });
});

it("distinguishes a successful empty list from a failed read so the client can retry outages", async () => {
  reader.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error("private upstream details"));
  const request = new Request("https://campus.syu.kr/api/banners?placement=home");
  const empty = await GET(request);
  expect(empty.status).toBe(200);
  expect(await empty.json()).toEqual({ banners: [] });
  const failure = await GET(request);
  expect(failure.status).toBe(503);
  expect(failure.headers.get("cache-control")).toBe("no-store");
  expect(await failure.text()).not.toContain("private upstream details");
});

it("rejects unknown placements before querying published content", async () => {
  const response = await GET(new Request("https://campus.syu.kr/api/banners?placement=private"));
  expect(response.status).toBe(400);
  expect(reader).not.toHaveBeenCalled();
});

it("reads a group once and returns the same uncached banner response shape", async () => {
  const request = new Request("https://campus.syu.kr/api/banners?placements=home,site-top,popup");
  const response = await GET(request);
  expect(groupedReader).toHaveBeenCalledExactlyOnceWith(["home", "site-top", "popup"]);
  expect(reader).not.toHaveBeenCalled();
  expect(await response.json()).toEqual({ banners: [] });
  expect(response.headers.get("cache-control")).toBe("no-store");

  groupedReader.mockRejectedValueOnce(new Error("private upstream details"));
  const failure = await GET(request);
  expect(failure.status).toBe(503);
  expect(await failure.json()).toEqual({ error: "Banners unavailable" });
});

it.each(["home,home", "home,private", "home,site-top,popup,popup", "", "popup&placement=home"])(
  "rejects an ambiguous or invalid placement group %s",
  async (query) => {
    const response = await GET(new Request(`https://campus.syu.kr/api/banners?placements=${query}`));
    expect(response.status).toBe(400);
    expect(groupedReader).not.toHaveBeenCalled();
    expect(reader).not.toHaveBeenCalled();
  },
);
