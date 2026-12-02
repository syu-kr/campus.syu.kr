// @vitest-environment node
import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";

const { collection, commit, send } = vi.hoisted(() => ({
  collection: vi.fn(),
  commit: vi.fn(),
  send: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({ initializeFirebaseAdmin: vi.fn() }));
vi.mock("@/lib/firebaseMessaging", () => ({ sendFCMMessage: send }));
vi.mock("@/lib/server/firestore", () => ({
  admin: {
    firestore: Object.assign(() => ({ collection, batch: () => ({ set: vi.fn(), commit }) }), {
      Timestamp: { fromDate: (value: Date) => value },
    }),
  },
}));

import { POST } from "./route";

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

it("removes an invalid token only if its active snapshot still matches", async () => {
  const token = "synthetic-invalid-token";
  const replacementToken = "synthetic-replaced-token";
  const updateTime = new Date("2026-12-02T00:00:00Z");
  const newerUpdate = new Date("2026-12-02T00:01:00Z");
  const makeDevice = (value: string, currentUpdate: Date) => ({
    id: createHash("sha256").update(value).digest("hex"),
    get: () => value,
    updateTime,
    ref: {
      delete: vi.fn(async (precondition: { lastUpdateTime: Date }) => {
        if (precondition.lastUpdateTime !== currentUpdate) throw { code: 9 };
      }),
    },
  });
  const device = makeDevice(token, updateTime);
  const replacement = makeDevice(replacementToken, newerUpdate);
  collection.mockImplementation((name: string) => name === "user_devices"
    ? { where: () => ({ get: async () => ({ docs: [device, replacement] }) }) }
    : { doc: () => ({ id: "sent-log" }) });
  send.mockResolvedValue({ invalidTokens: [token, replacementToken], successCount: 0, failureCount: 2 });
  vi.stubEnv("PUSH_API_KEY", "local-test-value");

  const response = await POST(new NextRequest("https://campus.syu.kr/api/notifications/send", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": "local-test-value" },
    body: JSON.stringify({ title: "Local test", body: "Local test", category: "campus" }),
  }));

  expect(response.status).toBe(200);
  expect(device.ref.delete).toHaveBeenCalledExactlyOnceWith({ lastUpdateTime: updateTime });
  expect(replacement.ref.delete).toHaveBeenCalledExactlyOnceWith({ lastUpdateTime: updateTime });
  expect(commit).toHaveBeenCalledOnce();
});
