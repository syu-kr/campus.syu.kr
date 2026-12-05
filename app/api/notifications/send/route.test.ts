import { Timestamp } from "firebase-admin/firestore";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { hashNotificationRequest } from "@/lib/server/notification-send-request";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({ firebase: vi.fn(), fcm: vi.fn(), db: vi.fn() }));
vi.mock("@/lib/firebaseAdmin", () => ({ initializeFirebaseAdmin: mocks.firebase }));
vi.mock("@/lib/firebaseMessaging", () => ({ sendFCMMessage: mocks.fcm }));
vi.mock("@/lib/server/firestore", async () => ({
  admin: { firestore: Object.assign(mocks.db, { Timestamp: (await import("firebase-admin/firestore")).Timestamp }) },
}));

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

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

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

const legacyDate = "2026-12-07";
const legacyOpen = "2026-12-06T23:02:00.000Z";
const legacyHash = hashNotificationRequest({ title: "공지", body: "공지 확인", category: "daily-summary", dedupeKey: `daily-summary:${legacyDate}` });
const legacyNotification = (body = {}) => notification({ scheduledFor: undefined, legacyScheduledFor: legacyDate, ...body });

function mockDeliveryStore(existingHash?: string, tokens: string[] = []) {
  const sendLock = { collection: "notification_send_locks" };
  const transactionSet = vi.fn();
  const commit = vi.fn();
  const batchSet = vi.fn();
  const stored = { request_hash: existingHash, status: "sent", data: { tokensCount: 0, successCount: 0, failureCount: 0 } };
  mocks.db.mockReturnValue({
    collection: (name: string) => ({
      doc: () => name === sendLock.collection ? sendLock : { id: "receipt", collection: name },
      where: () => ({ get: async () => ({ docs: tokens.map(token => ({ data: () => ({ fcm_token: token }) })) }) }),
    }),
    runTransaction: (work: (transaction: unknown) => Promise<unknown>) => work({
      get: async () => ({ exists: Boolean(existingHash), get: (key: keyof typeof stored) => stored[key] }),
      set: transactionSet,
    }),
    batch: () => ({ set: batchSet, commit }),
  });
  return { sendLock, transactionSet, batchSet, commit };
}

it("commits an exact-slot legacy receipt only with the new complete send outcome", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(legacyOpen));
  const writes = mockDeliveryStore();
  expect((await POST(legacyNotification())).status).toBe(200);
  expect(writes.transactionSet).toHaveBeenCalledWith(writes.sendLock, expect.objectContaining({
    request_hash: legacyHash, status: "sending",
  }));
  expect(writes.transactionSet.mock.calls[0][1]).not.toHaveProperty("legacy_scheduled_receipt");
  expect(writes.batchSet).toHaveBeenCalledWith(writes.sendLock, expect.objectContaining({
    status: "sent",
    legacy_scheduled_receipt: {
      scheduled_at: Timestamp.fromDate(new Date("2026-12-06T23:00:00.000Z")),
      started_at: Timestamp.fromDate(new Date(legacyOpen)),
      request_hash: legacyHash,
    },
  }), { merge: true });
  expect(writes.commit).toHaveBeenCalledTimes(1);
});

it.each([legacyHash, "b".repeat(64)])("never attributes or repeats an existing send lock %s", async priorHash => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(legacyOpen));
  const writes = mockDeliveryStore(priorHash);
  const response = await POST(legacyNotification());
  expect(response.status).toBe(priorHash === legacyHash ? 200 : 409);
  if (priorHash === legacyHash) expect(await response.json()).toMatchObject({ alreadyProcessed: true });
  expect(writes.transactionSet).not.toHaveBeenCalled();
  expect(writes.commit).not.toHaveBeenCalled();
  expect(mocks.fcm).not.toHaveBeenCalled();
});

it.each(["2026-12-06T22:59:59.000Z", "2026-12-06T23:30:00.000Z"])("keeps off-slot legacy sending without adding provenance at %s", async now => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(now));
  const writes = mockDeliveryStore();
  expect((await POST(legacyNotification())).status).toBe(200);
  expect(writes.batchSet.mock.calls.find(([ref]) => ref === writes.sendLock)?.[1]).not.toHaveProperty("legacy_scheduled_receipt");
  expect(writes.commit).toHaveBeenCalledTimes(1);
});

it("does not mark partial legacy delivery as a complete receipt", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(legacyOpen));
  const writes = mockDeliveryStore(undefined, ["synthetic-subscription"]);
  mocks.fcm.mockResolvedValueOnce({ successCount: 0, failureCount: 1, invalidTokens: [] });
  expect((await POST(legacyNotification())).status).toBe(200);
  expect(writes.batchSet.mock.calls.find(([ref]) => ref === writes.sendLock)?.[1]).not.toHaveProperty("legacy_scheduled_receipt");
  expect(writes.commit).toHaveBeenCalledTimes(1);
});

it.each([{ legacyScheduledFor: "2026-12-08" }, { scheduledFor: legacyDate }])("rejects contradictory provenance %j", async fields => {
  expect((await POST(legacyNotification(fields))).status).toBe(400);
  expect(mocks.firebase).not.toHaveBeenCalled();
});
