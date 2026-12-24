import { describe, expect, it, vi } from "vitest";
import { createDailyPushSender, runScheduledDailyPush, type DailyPushRecord, type ScheduledPushDeps } from "./daily-push-scheduled";
import { dailyPushSlotForDate, dailyPushSlotFromScheduleTime } from "./daily-push-slot";

const slot = dailyPushSlotForDate("2026-12-07")!;

function testDeps(initialRecord?: DailyPushRecord) {
  let record = initialRecord;
  const deps = {
    now: vi.fn(() => slot.scheduledAt + 1000),
    readSnapshot: vi.fn<ScheduledPushDeps["readSnapshot"]>().mockResolvedValue({
      data: [{ title: "일요일 공지", date: "2026.12.6" }, { title: "월요일 공지", date: "2026.12.7" }],
      source: "firebase-storage", version: "fixture-v1",
      sourceHealth: { status: "fresh", lastSuccessAt: "2026-12-06T11:30:00Z", lastAttemptAt: "2026-12-06T11:30:00Z" },
    }),
    buildCopy: vi.fn<ScheduledPushDeps["buildCopy"]>().mockResolvedValue({
      copy: { title: "일요일 공지", body: "공지 한 건" },
      source: "fallback", promptVersion: "test", model: null, reason: null,
    }),
    store: {
      read: vi.fn(async () => record),
      prepare: vi.fn<ScheduledPushDeps["store"]["prepare"]>(async payload => record ??= { status: "prepared", payload }),
      claim: vi.fn(async () => {
        if (record?.status !== "prepared") return false;
        record = { status: "dispatching" };
        return true;
      }),
      finish: vi.fn<ScheduledPushDeps["store"]["finish"]>(async status => { record = { status }; }),
    },
    send: vi.fn<ScheduledPushDeps["send"]>().mockResolvedValue("sent"),
  };
  return deps;
}

describe("daily push schedule", () => {
  it("maps the scheduled Monday KST instant to Sunday notices and the existing dedupe key", () => {
    expect(dailyPushSlotFromScheduleTime("2026-12-06T23:00:00Z")).toEqual(slot);
    expect(dailyPushSlotFromScheduleTime("2026-12-07T08:00:00+09:00")).toEqual(slot);
    expect(slot).toMatchObject({ targetDate: "2026-12-06", dedupeKey: "daily-summary:2026-12-07" });
    expect(dailyPushSlotFromScheduleTime("2026-12-06T23:01:00Z")).toBeUndefined();
    expect(dailyPushSlotFromScheduleTime("2026-02-30T23:00:00Z")).toBeUndefined();
    expect(dailyPushSlotForDate("2026-12-06")).toBeUndefined();
    expect(dailyPushSlotForDate("2026-02-30")).toBeUndefined();
  });

  it.each([
    "2026-12-06T23:00:01.211611Z",
    "2026-12-07T08:00:01.211611+09:00",
    "2026-12-07T08:00:59.999999999+09:00",
  ])("normalizes Scheduler timestamp %s to the same slot", (header) => {
    expect(dailyPushSlotFromScheduleTime(header)).toEqual(slot);
  });

  it.each([
    "2026-12-07T07:59:59.999999+09:00",
    "2026-12-07T08:01:00+09:00",
    "2026-12-07T08:00:01.211611+08:00",
    "2026-12-06T08:00:01.211611+09:00",
    "2026-12-07T08:00:60.211611+09:00",
    "2026-12-07T08:00:01.211611+09:60",
  ])("does not normalize an invalid or out-of-slot timestamp %s", (header) => {
    expect(dailyPushSlotFromScheduleTime(header)).toBeUndefined();
  });

  it("does not process a future, expired, or previous-day request", async () => {
    const deps = testDeps();
    for (const [time, state] of [[slot.scheduledAt - 1, "too-early"], [slot.deadline, "expired"], [slot.deadline + 86_400_000, "expired"]] as const) {
      deps.now.mockReturnValue(time);
      await expect(runScheduledDailyPush(slot, deps)).resolves.toBe(state);
    }
    expect(deps.store.read).not.toHaveBeenCalled();
    expect(deps.send).not.toHaveBeenCalled();
  });

  it("reads only target-day notices, freezes one payload, and dispatches once under overlap", async () => {
    const deps = testDeps();
    await Promise.all([runScheduledDailyPush(slot, deps), runScheduledDailyPush(slot, deps)]);
    expect(deps.buildCopy).toHaveBeenCalledWith([
      expect.objectContaining({ category: "academic", count: 1, titles: ["일요일 공지"] }),
      expect.objectContaining({ category: "scholarship", count: 1, titles: ["일요일 공지"] }),
    ], slot);
    expect(deps.send).toHaveBeenCalledExactlyOnceWith({ title: "일요일 공지", body: "공지 한 건", dataVersion: "fixture-v1" }, slot);
    await expect(runScheduledDailyPush(slot, deps)).resolves.toBe("sent");
    expect(deps.send).toHaveBeenCalledOnce();
  });

  it("uses a durable prepared copy without reading new sources or regenerating text", async () => {
    const payload = { title: "frozen", body: "frozen body", dataVersion: "v1" };
    const deps = testDeps({ status: "prepared", payload });
    deps.send.mockRejectedValueOnce(new Error("unknown response"));
    await expect(runScheduledDailyPush(slot, deps)).resolves.toBe("held");
    await expect(runScheduledDailyPush(slot, deps)).resolves.toBe("held");
    expect(deps.send).toHaveBeenCalledExactlyOnceWith(payload, slot);
    expect(deps.readSnapshot).not.toHaveBeenCalled();
    expect(deps.buildCopy).not.toHaveBeenCalled();
  });

  it.each(["stale", "bundled", "old", "future", "mixed-version", "unrecorded"])("defers %s source data before touching any slot state", async failure => {
    const deps = testDeps();
    const passing = await deps.readSnapshot("announcements-academic.json");
    const variants = {
      stale: { ...passing, sourceHealth: { ...passing.sourceHealth!, status: "stale" as const } },
      bundled: { ...passing, source: "bundled-fallback" as const },
      old: { ...passing, sourceHealth: { ...passing.sourceHealth!, lastSuccessAt: "2026-12-06T11:16:59Z" } },
      future: { ...passing, sourceHealth: { ...passing.sourceHealth!, lastSuccessAt: "2026-12-06T23:00:03Z" } },
      "mixed-version": { ...passing, version: "fixture-v2" },
      unrecorded: { ...passing, sourceHealth: undefined },
    };
    deps.readSnapshot.mockResolvedValueOnce(passing).mockResolvedValueOnce(variants[failure as keyof typeof variants]);
    await expect(runScheduledDailyPush(slot, deps)).resolves.toBe("sources-unavailable");
    expect(deps.store.prepare).not.toHaveBeenCalled();
    expect(deps.send).not.toHaveBeenCalled();
  });

  it("rechecks the deadline after a slow claim and does not call the sender", async () => {
    const deps = testDeps({ status: "prepared", payload: { title: "frozen", body: "frozen", dataVersion: "v1" } });
    deps.store.claim.mockImplementationOnce(async () => {
      deps.now.mockReturnValue(slot.deadline);
      return true;
    });
    await expect(runScheduledDailyPush(slot, deps)).resolves.toBe("expired");
    expect(deps.send).not.toHaveBeenCalled();
  });

  it("leaves the slot claimed when a successful send cannot be durably acknowledged", async () => {
    const deps = testDeps();
    deps.store.finish.mockRejectedValueOnce(new Error("write outcome unknown"));
    await expect(runScheduledDailyPush(slot, deps)).resolves.toBe("record-unconfirmed");
    await expect(runScheduledDailyPush(slot, deps)).resolves.toBe("dispatching");
    expect(deps.send).toHaveBeenCalledOnce();
  });
});

it.each([
  [{ tokensCount: 10, successCount: 9, failureCount: 1 }, "held"],
  [{ tokensCount: 10, successCount: 0, failureCount: 10 }, "held"],
  [{ tokensCount: 0, successCount: 0, failureCount: 0 }, "no-recipients"],
  [{ tokensCount: 10, successCount: 10, failureCount: 0 }, "sent"],
  [{ tokensCount: 10, successCount: 0, failureCount: 0 }, "held"],
])("classifies delivery counts without retrying", async (data, outcome) => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ success: true, data }));
  const send = createDailyPushSender("https://fixture.invalid", "fixture-key", fetcher);
  await expect(send({ title: "title", body: "body" }, slot)).resolves.toBe(outcome);
  expect(fetcher).toHaveBeenCalledOnce();
  expect(fetcher.mock.calls[0][0]).toEqual(new URL("https://fixture.invalid/api/notifications/send"));
  expect(fetcher.mock.calls[0][1]).toMatchObject({ method: "POST", redirect: "error" });
  expect(JSON.parse(fetcher.mock.calls[0][1]?.body as string)).toMatchObject({ scheduledFor: "2026-12-07", dedupeKey: "daily-summary:2026-12-07" });
});
