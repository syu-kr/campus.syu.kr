import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { dailyPushSlotForDate } from "../lib/server/daily-push-slot";
import { readDailyPushTerminalObservation } from "./daily-push-terminal-observation";

const project = "syu-push-observation";
const slot = dailyPushSlotForDate("2026-12-04")!;
const keyHash = createHash("sha256").update(slot.dedupeKey).digest("hex");
const baseName = `projects/${project}/databases/(default)/documents`;
const text = (stringValue: string) => ({ stringValue });
const ts = (timestampValue: string) => ({ timestampValue });
const iso = (time: number) => new Date(time).toISOString();
const terminalAt = iso(slot.scheduledAt + 60_000);

function scheduled(status: string, at = terminalAt, persistedAt = at) {
  return {
    name: `${baseName}/notifications_scheduled/${keyHash}`,
    updateTime: persistedAt,
    fields: {
      type: text("daily-summary"), status: text(status), dedupeKey: text(slot.dedupeKey),
      koreaDate: text(slot.koreaDate), targetDate: text(slot.targetDate),
      scheduledAt: ts(iso(slot.scheduledAt)), updatedAt: ts(at),
    },
  };
}

function sendLock(tokensCount: string, successCount: string, failureCount: string, at = terminalAt, persistedAt = at) {
  return {
    name: `${baseName}/notification_send_locks/${keyHash}`,
    updateTime: persistedAt,
    fields: {
      status: text("sent"), dedupe_key: text(slot.dedupeKey), sent_at: ts(at),
      data: { mapValue: { fields: {
        tokensCount: { integerValue: tokensCount }, successCount: { integerValue: successCount }, failureCount: { integerValue: failureCount },
      } } },
    },
  };
}

describe("daily push terminal observer", () => {
  it("reads only masked status and timing for the exact slot, and uses the document commit time", async () => {
    const persistedAt = iso(slot.scheduledAt + 65_000);
    const get = vi.fn<(url: string) => Promise<unknown>>().mockResolvedValue(scheduled("sent", terminalAt, persistedAt));
    expect(await readDailyPushTerminalObservation(project, slot, get)).toEqual({
      state: "on-time", status: "sent", completedAt: Date.parse(persistedAt),
    });
    expect(get).toHaveBeenCalledTimes(1);
    const url = new URL(get.mock.calls[0][0]);
    expect(url.origin).toBe("https://firestore.googleapis.com");
    expect(url.pathname).toBe(`/v1/${baseName}/notifications_scheduled/${keyHash}`);
    expect(url.searchParams.getAll("mask.fieldPaths")).toEqual([
      "type", "status", "dedupeKey", "koreaDate", "targetDate", "scheduledAt", "updatedAt",
    ]);
  });

  it("reports early and deadline completions separately from an on-time no-recipient result", async () => {
    const get = vi.fn()
      .mockResolvedValueOnce(scheduled("no-recipients"))
      .mockResolvedValueOnce(scheduled("sent", iso(slot.scheduledAt - 1)))
      .mockResolvedValueOnce(scheduled("sent", iso(slot.deadline - 1), iso(slot.deadline)));
    expect(await readDailyPushTerminalObservation(project, slot, get)).toMatchObject({ state: "on-time", status: "no-recipients" });
    expect(await readDailyPushTerminalObservation(project, slot, get)).toEqual({
      state: "before-slot", status: "sent", completedAt: slot.scheduledAt - 1,
    });
    expect(await readDailyPushTerminalObservation(project, slot, get)).toEqual({
      state: "late", status: "sent", completedAt: slot.deadline,
    });
  });

  it("distinguishes missing, in-progress, malformed and unreadable evidence", async () => {
    const get = vi.fn().mockResolvedValue(undefined);
    expect(await readDailyPushTerminalObservation(project, slot, get)).toEqual({ state: "missing" });
    get.mockResolvedValueOnce(scheduled("dispatching"));
    expect(await readDailyPushTerminalObservation(project, slot, get)).toEqual({ state: "unconfirmed", status: "dispatching" });
    get.mockResolvedValueOnce(scheduled("held"));
    expect(await readDailyPushTerminalObservation(project, slot, get)).toEqual({ state: "unconfirmed", status: "held" });
    get.mockResolvedValueOnce(scheduled("sent", "2026-11-31T23:00:07.000Z"));
    expect(await readDailyPushTerminalObservation(project, slot, get)).toEqual({ state: "unconfirmed" });
    get.mockResolvedValueOnce({ ...scheduled("sent"), name: `${baseName}/bad` });
    expect(await readDailyPushTerminalObservation(project, slot, get)).toEqual({ state: "unconfirmed" });
    get.mockRejectedValueOnce(new Error("Firestore unavailable"));
    await expect(readDailyPushTerminalObservation(project, slot, get)).rejects.toThrow("Firestore unavailable");
  });

  it("accepts a legacy completion only with a correlated lock and all recipients accounted for", async () => {
    const get = vi.fn<(url: string) => Promise<unknown>>()
      .mockResolvedValueOnce(scheduled("success"))
      .mockResolvedValueOnce(sendLock("23", "23", "0"))
      .mockResolvedValueOnce(scheduled("success"))
      .mockResolvedValueOnce(sendLock("0", "0", "0"));
    expect(await readDailyPushTerminalObservation(project, slot, get)).toMatchObject({ state: "on-time", status: "sent" });
    expect(await readDailyPushTerminalObservation(project, slot, get)).toMatchObject({ state: "on-time", status: "no-recipients" });
    const lockUrl = new URL(get.mock.calls[1][0]);
    expect(lockUrl.pathname).toBe(`/v1/${baseName}/notification_send_locks/${keyHash}`);
    expect(lockUrl.searchParams.getAll("mask.fieldPaths")).toEqual([
      "status", "dedupe_key", "sent_at", "data.tokensCount", "data.successCount", "data.failureCount",
    ]);
  });

  it("retains a legacy send before the slot when its write crosses the start boundary", async () => {
    const get = vi.fn().mockResolvedValueOnce(scheduled("success"))
      .mockResolvedValueOnce(sendLock("23", "23", "0", iso(slot.scheduledAt - 1), iso(slot.scheduledAt + 1)));
    expect(await readDailyPushTerminalObservation(project, slot, get)).toEqual({
      state: "before-slot", status: "sent", completedAt: slot.scheduledAt - 1,
    });
  });

  it.each([
    sendLock("23", "22", "1"),
    sendLock("9007199254740992", "9007199254740992", "0"),
    sendLock("-1", "-1", "0"),
    undefined,
    { ...sendLock("23", "23", "0"), fields: { ...sendLock("23", "23", "0").fields, dedupe_key: text("daily-summary:other") } },
  ])("does not use a partial, invalid or mismatched legacy delivery lock", async (lock) => {
    const get = vi.fn().mockResolvedValueOnce(scheduled("success")).mockResolvedValueOnce(lock);
    expect(await readDailyPushTerminalObservation(project, slot, get)).toEqual({ state: "unconfirmed", status: "success" });
  });

  it("keeps orphaned locks unconfirmed and rejects unexpected project paths before any read", async () => {
    const get = vi.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce(sendLock("23", "23", "0"));
    expect(await readDailyPushTerminalObservation(project, slot, get)).toEqual({ state: "unconfirmed" });
    await expect(readDailyPushTerminalObservation("../other", slot, get)).rejects.toThrow("Invalid notification observer project ID");
    expect(get).toHaveBeenCalledTimes(2);
  });
});
