// @vitest-environment node
import { createHash } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { hashNotificationRequest } from "@/lib/server/notification-send-request";

const { batchSet, collection, commit, initialize, runTransaction, send } = vi.hoisted(() => ({
  batchSet: vi.fn(),
  collection: vi.fn(),
  commit: vi.fn(),
  initialize: vi.fn(),
  runTransaction: vi.fn(),
  send: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({ initializeFirebaseAdmin: initialize }));
vi.mock("@/lib/firebaseMessaging", () => ({ sendFCMMessage: send }));
vi.mock("@/lib/server/firestore", async () => ({
  admin: {
    firestore: Object.assign(() => ({ collection, runTransaction, batch: () => ({ set: batchSet, commit }) }), {
      Timestamp: (await import("firebase-admin/firestore")).Timestamp,
    }),
  },
}));

import { POST } from "./route";

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

function scheduledNotification(dedupeKey = "daily-summary:2026-12-07", overrides = {}) {
  vi.stubEnv("PUSH_API_KEY", "fixture-key");
  return new NextRequest("https://fixture.invalid/api/notifications/send", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": "fixture-key" },
    body: JSON.stringify({ title: "공지", body: "공지 확인", category: "daily-summary", scheduledFor: "2026-12-07", dedupeKey, ...overrides }),
  });
}

const slotStart = Date.parse("2026-12-06T23:00:00Z");
const slotDeadline = Date.parse("2026-12-06T23:30:00Z");

it("rejects an expired slot at the send endpoint before Firebase or FCM", async () => {
  vi.spyOn(Date, "now").mockReturnValue(slotDeadline);
  expect((await POST(scheduledNotification())).status).toBe(409);
  expect(initialize).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});

it("rejects an explicit slot that conflicts with the notification dedupe key", async () => {
  vi.spyOn(Date, "now").mockReturnValue(slotStart);
  expect((await POST(scheduledNotification("daily-summary:2026-12-08"))).status).toBe(400);
  expect(initialize).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});

it("rechecks the dispatch deadline after loading device snapshots", async () => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(slotStart);
  const device = { id: "device", get: () => "synthetic-active-token", ref: { delete: vi.fn() } };
  const getDevices = async () => {
    clock.mockReturnValue(slotDeadline);
    return { docs: [device] };
  };
  collection.mockImplementation((name: string) => name === "user_devices"
    ? { where: () => ({ get: getDevices }) }
    : { doc: () => ({ set: vi.fn().mockResolvedValue(undefined) }) });
  runTransaction.mockResolvedValue({});

  expect((await POST(scheduledNotification())).status).toBe(409);
  expect(runTransaction).toHaveBeenCalledOnce();
  expect(send).not.toHaveBeenCalled();
  expect(device.ref.delete).not.toHaveBeenCalled();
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

const legacyDate = "2026-12-07";
const legacyOpen = "2026-12-06T23:02:00.000Z";
const legacyHash = hashNotificationRequest({ title: "공지", body: "공지 확인", category: "daily-summary", dedupeKey: `daily-summary:${legacyDate}` });
const legacyNotification = (body = {}) => scheduledNotification(undefined, { scheduledFor: undefined, legacyScheduledFor: legacyDate, ...body });

function mockDeliveryStore(existingHash?: string, tokens: string[] = [], overrides = {}) {
  const sendLock = { collection: "notification_send_locks", set: vi.fn() };
  const transactionSet = vi.fn();
  const stored = { request_hash: existingHash, status: "sent", data: { tokensCount: 0, successCount: 0, failureCount: 0 }, ...overrides };
  collection.mockImplementation((name: string) => ({
    doc: () => name === sendLock.collection ? sendLock : { id: "receipt", collection: name },
    where: () => ({ get: async () => ({ docs: tokens.map(token => ({ id: "fixture-device", get: () => token })) }) }),
  }));
  runTransaction.mockImplementation(work => work({
    get: async () => ({ exists: Boolean(existingHash), get: (key: keyof typeof stored) => stored[key] }),
    set: transactionSet,
  }));
  return { sendLock, transactionSet, batchSet, commit };
}

it("keeps deadline-interrupted deliveries locked with the exact unsent count", async () => {
  vi.spyOn(Date, "now").mockReturnValue(slotDeadline - 500);
  const writes = mockDeliveryStore(undefined, Array.from({ length: 501 }, (_, i) => `synthetic-${i}`));
  send.mockResolvedValueOnce({ successCount: 499, failureCount: 1, invalidTokens: [], unsentCount: 1 });
  const response = await POST(scheduledNotification());
  expect(send.mock.calls[0][5]).toBe(slotDeadline);
  const data = { tokensCount: 501, successCount: 499, failureCount: 1, unsentCount: 1 };
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ success: false, data });
  expect(writes.sendLock.set).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ status: "incomplete", data }), { merge: true },
  );
  expect(commit).not.toHaveBeenCalled();
});

it.each([
  { status: "incomplete" },
  { data: undefined },
  { data: { tokensCount: 1, successCount: 1 } },
  { data: { tokensCount: 1, successCount: 0, failureCount: 0 } },
  { data: { tokensCount: "0", successCount: 0, failureCount: 0 } },
  { data: { tokensCount: 0, successCount: 0, failureCount: 0, unsentCount: 1 } },
])("does not acknowledge or repeat a malformed or interrupted send (%j)", async overrides => {
  vi.spyOn(Date, "now").mockReturnValue(slotStart);
  const writes = mockDeliveryStore(legacyHash, [], overrides);
  const response = await POST(scheduledNotification());
  expect(response.status).toBe(409);
  expect(writes.transactionSet).not.toHaveBeenCalled();
  expect(writes.sendLock.set).not.toHaveBeenCalled();
  expect(commit).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});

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
  expect(send).not.toHaveBeenCalled();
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
  send.mockResolvedValueOnce({ successCount: 0, failureCount: 1, invalidTokens: [] });
  expect((await POST(legacyNotification())).status).toBe(200);
  expect(writes.batchSet.mock.calls.find(([ref]) => ref === writes.sendLock)?.[1]).not.toHaveProperty("legacy_scheduled_receipt");
  expect(writes.commit).toHaveBeenCalledTimes(1);
});

it.each([{ legacyScheduledFor: "2026-12-08" }, { scheduledFor: legacyDate }])("rejects contradictory provenance %j", async fields => {
  expect((await POST(legacyNotification(fields))).status).toBe(400);
  expect(initialize).not.toHaveBeenCalled();
});
