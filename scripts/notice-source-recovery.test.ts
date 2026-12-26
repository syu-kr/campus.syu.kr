// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { CrawlSourceHealth, DailyCrawlDataFile } from "../lib/crawl-data-contract";
import { planNoticeSourceRecovery, recoverNoticeSources } from "./notice-source-recovery";
import { runDailyCrawl } from "./run-daily-crawl";

const academic = "announcements-academic.json";
const scholarship = "announcements-scholarship.json";
const recoveryTime = "2026-12-11T05:17:00+09:00";
const freshAfterEvening = "2026-12-10T20:17:00+09:00";

function fresh(time: string): CrawlSourceHealth {
  return { status: "fresh", lastSuccessAt: time, lastAttemptAt: time };
}

const existing = {
  [academic]: fresh("2026-12-10T10:33:52+09:00"),
  [scholarship]: fresh("2026-12-10T10:33:55+09:00"),
};
const ready = { [academic]: fresh(freshAfterEvening), [scholarship]: fresh(freshAfterEvening) };

describe("morning notice recovery", () => {
  it("picks only missing sources against the same evening cutoff used by the push", () => {
    const now = new Date(recoveryTime);
    expect(planNoticeSourceRecovery(existing, now)?.files).toEqual([academic, scholarship]);
    expect(planNoticeSourceRecovery({ ...existing, [academic]: ready[academic] }, now)?.files).toEqual([scholarship]);
    expect(planNoticeSourceRecovery(ready, now)).toBeUndefined();
    expect(planNoticeSourceRecovery({
      ...ready, [scholarship]: { ...ready[scholarship], status: "stale" },
    }, now)?.files).toEqual([scholarship]);
  });

  it.each([
    "2026-12-10T23:59:59+09:00", "2026-12-11T05:16:59+09:00", "2026-12-11T07:30:00+09:00",
    "2026-12-11T08:00:00+09:00", "2026-12-11T10:17:00+09:00", "2026-12-12T05:17:00+09:00",
  ])("does not call a crawler for an ineligible execution time (%s)", async time => {
    const collect = vi.fn();
    const activate = vi.fn();
    expect(await recoverNoticeSources({ now: () => new Date(time), read: async () => ({ revision: 138, health: existing }),
      collect, activate })).toBe("skipped");
    expect(collect).not.toHaveBeenCalled();
    expect(activate).not.toHaveBeenCalled();
  });

  it("stops before a second child at 07:30 while allowing a previous child to finish", async () => {
    let clock = new Date("2026-12-11T07:29:59+09:00");
    const activate = vi.fn();
    const result = await recoverNoticeSources({
      now: () => clock, read: async () => ({ revision: 42, health: existing }), activate,
      collect: async (_, shouldStart) => {
        expect(shouldStart()).toBe(true);
        clock = new Date("2026-12-11T07:30:00+09:00");
        expect(shouldStart()).toBe(false);
        return existing;
      },
    });
    expect(result).toBe("expired");
    expect(activate).not.toHaveBeenCalled();
  });

  it("reports a late activation acknowledgement without retrying the commit", async () => {
    let clock = new Date(recoveryTime);
    const activate = vi.fn(async () => {
      clock = new Date("2026-12-11T07:55:01+09:00");
      return true;
    });
    const result = await recoverNoticeSources({
      now: () => clock, read: async () => ({ revision: 42, health: existing }), activate,
      collect: async () => ready,
    });
    expect(result).toBe("late-confirmation");
    expect(activate).toHaveBeenCalledOnce();
  });

  it("uses Sunday evening as the cutoff for a Monday slot", () => {
    const plan = planNoticeSourceRecovery(ready, new Date("2026-12-14T05:18:00+09:00"));
    expect(plan?.slot.targetDate).toBe("2026-12-13");
  });

  it("does not crawl or activate when the current consolidated snapshot is already eligible", async () => {
    const collect = vi.fn();
    const activate = vi.fn();
    expect(await recoverNoticeSources({ now: () => new Date(recoveryTime), read: async () => ({ revision: 138, health: ready }),
      collect, activate })).toBe("skipped");
    expect(collect).not.toHaveBeenCalled();
    expect(activate).not.toHaveBeenCalled();
  });

  it("sends only selected validated notice overrides and an exact active revision to the activation adapter", async () => {
    const collect = vi.fn().mockResolvedValue(ready);
    const activate = vi.fn().mockResolvedValue(true);
    const health = { ...existing, [academic]: ready[academic] };
    expect(await recoverNoticeSources({ now: () => new Date(recoveryTime), read: async () => ({ revision: 138, health }),
      collect, activate })).toBe("activated");
    expect(collect).toHaveBeenCalledWith([scholarship], expect.any(Function));
    expect(activate).toHaveBeenCalledExactlyOnceWith({ expectedRevision: 138, files: [scholarship],
      finishBy: Date.parse("2026-12-11T07:55:00+09:00"), health: ready });
  });

  it("does not activate a partial recovery", async () => {
    const activate = vi.fn();
    expect(await recoverNoticeSources({ now: () => new Date(recoveryTime), read: async () => ({ revision: 138, health: existing }),
      collect: async () => ({ ...existing, [academic]: ready[academic] }), activate })).toBe("sources-unavailable");
    expect(activate).not.toHaveBeenCalled();
  });

  it("does not activate if another publisher replaces the active revision", async () => {
    const read = vi.fn().mockResolvedValueOnce({ revision: 138, health: existing }).mockResolvedValueOnce({ revision: 139, health: ready });
    const activate = vi.fn();
    expect(await recoverNoticeSources({ now: () => new Date(recoveryTime), read, collect: async () => ready, activate })).toBe("superseded");
    expect(activate).not.toHaveBeenCalled();
  });

  it("does not retry a lost compare-and-set at the activation adapter", async () => {
    const activate = vi.fn().mockResolvedValue(false);
    expect(await recoverNoticeSources({ now: () => new Date(recoveryTime), read: async () => ({ revision: 138, health: existing }),
      collect: async () => ready, activate })).toBe("superseded");
    expect(activate).toHaveBeenCalledTimes(1);
  });

  it("reuses the real staged crawler and starts no second child or activation after the deadline", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "syu-notice-source-recovery-"));
    const healthPath = path.join(directory, "health.json");
    const data = Buffer.from("[]\n");
    const originalMeal = Buffer.from("do not touch the independent meal file\n");
    let clock = new Date(recoveryTime);
    const now = () => clock;
    const activate = vi.fn();
    const files: DailyCrawlDataFile[] = [];
    try {
      await Promise.all([
        writeFile(path.join(directory, academic), data),
        writeFile(path.join(directory, scholarship), data),
        writeFile(path.join(directory, "cafeteria-menu.json"), originalMeal),
        writeFile(healthPath, JSON.stringify({ files: existing })),
      ]);
      const result = await recoverNoticeSources({
        read: async () => ({ revision: 138, health: existing }), now, activate,
        collect: async (selected, shouldStart) => runDailyCrawl({ dataDir: directory, healthPath, now,
          recovery: { files: selected, shouldStart }, run: async ({ fileName }) => {
            files.push(fileName);
            await writeFile(path.join(directory, fileName), "invalid payload");
            clock = new Date("2026-12-11T07:55:00+09:00");
            return { exitCode: 0 };
          } }),
      });
      expect(result).toBe("expired");
      expect(files).toEqual([academic]);
      expect(activate).not.toHaveBeenCalled();
      expect(await readFile(path.join(directory, academic))).toEqual(data);
      expect(await readFile(path.join(directory, scholarship))).toEqual(data);
      expect(await readFile(path.join(directory, "cafeteria-menu.json"))).toEqual(originalMeal);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
