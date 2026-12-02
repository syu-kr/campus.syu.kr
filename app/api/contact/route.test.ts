import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const { add } = vi.hoisted(() => ({ add: vi.fn() }));
vi.mock("@/lib/server/firestore", () => ({
  getFirestore: () => ({ collection: () => ({ add }) }),
  nowTimestamp: () => "now",
}));
vi.mock("@/lib/server/http", async (original) => ({
  ...await original<typeof import("@/lib/server/http")>(),
  enforceRateLimit: vi.fn(),
}));

const origin = "https://campus.syu.kr";

beforeEach(() => add.mockReset().mockResolvedValue({ id: "test-inquiry" }));

it.each([
  [origin + "/en/academic/timetable?share=share-fixture#workspace", origin + "/en/academic/timetable"],
  ["/campus/bus-info?stop=sample#services", origin + "/campus/bus-info"],
  ["/en/more/meet/invite-fixture", ""],
  ["/campus/roommates/verify/finish?oobCode=auth-fixture", ""],
  ["/en/campus/roommates/post-fixture", ""],
  ["/campus%2Fbus-info", ""],
  ["https://campus.syu.kr.example.test/campus", ""],
  ["https://person:secret@campus.syu.kr/campus", ""],
  ["//example.test/campus", ""],
  ["invalid url", ""],
  [undefined, ""],
])("stores only eligible page context for %s", async (pageUrl, storedPageUrl) => {
  const response = await POST(new NextRequest(origin + "/api/contact", {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify({ type: "bug", title: "Test issue", message: "Issue details", pageUrl, manualPageUrl: true }),
  }));

  expect(response.status).toBe(200);
  expect(add).toHaveBeenCalledWith(expect.objectContaining({ page_url: storedPageUrl }));
});

it("normalizes the legacy page_url field for requests without an Origin header", async () => {
  const response = await POST(new NextRequest(origin + "/api/contact", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      type: "bug",
      title: "Test issue",
      message: "Issue details",
      page_url: origin + "/academic/timetable?share=legacy-fixture",
    }),
  }));

  expect(response.status).toBe(200);
  expect(add).toHaveBeenCalledWith(expect.objectContaining({ page_url: origin + "/academic/timetable" }));
});
