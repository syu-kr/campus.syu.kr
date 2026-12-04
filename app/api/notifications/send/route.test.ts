import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({ firebase: vi.fn(), fcm: vi.fn() }));
vi.mock("@/lib/firebaseAdmin", () => ({ initializeFirebaseAdmin: mocks.firebase }));
vi.mock("@/lib/firebaseMessaging", () => ({ sendFCMMessage: mocks.fcm }));

function notification(body = {}) {
  return new NextRequest("https://fixture.invalid/api/notifications/send", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": "fixture-key" },
    body: JSON.stringify({ title: "공지", body: "공지 확인", category: "daily-summary", scheduledFor: "2026-12-07", dedupeKey: "daily-summary:2026-12-07", ...body }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("PUSH_API_KEY", "fixture-key");
});

afterEach(() => vi.unstubAllEnvs());

it("rejects an expired slot at the send endpoint before Firebase or FCM", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-06T23:30:00Z"));
  expect((await POST(notification())).status).toBe(409);
  expect(mocks.firebase).not.toHaveBeenCalled();
  expect(mocks.fcm).not.toHaveBeenCalled();
});

it("rejects an explicit slot that conflicts with the notification dedupe key", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-06T23:01:00Z"));
  expect((await POST(notification({ dedupeKey: "daily-summary:2026-12-08" }))).status).toBe(400);
  expect(mocks.firebase).not.toHaveBeenCalled();
  expect(mocks.fcm).not.toHaveBeenCalled();
});
