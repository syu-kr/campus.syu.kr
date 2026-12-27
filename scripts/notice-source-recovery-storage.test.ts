// @vitest-environment node
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { POST as scheduledPush } from "../app/api/internal/daily-notification/route";
import { PUBLIC_DATA_FILES, type PublicDataFile } from "../lib/public-data-snapshot";
import { buildDailyPushCopy } from "../lib/server/daily-push-copy";
import {
  dailyPushDefaults, inspectDailyPushSources, runScheduledDailyPush, type ScheduledPushDeps,
} from "../lib/server/daily-push-scheduled";
import { dailyPushSlotForDate } from "../lib/server/daily-push-slot";
import { createDailyPushStore } from "../lib/server/daily-push-store";
import {
  activatePublicSnapshot, activePublicDataReference, buildPublicDataSnapshotFromActive, firebasePublicDataStore,
  readPublicSnapshotBytes, snapshotFromPayloads, uploadPublicSnapshot, type PublicDataStore,
} from "../lib/server/public-data-storage";
import { recoverStoredNoticeSources } from "./notice-source-recovery-storage";
import { runCrawler } from "./run-daily-crawl";

const schedulerIdentity = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock("../lib/server/scheduler-oidc", () => ({ verifySchedulerOidc: schedulerIdentity.verify }));

const project = "demo-syu-notice-recovery";
const bucket = `${project}.appspot.com`;
const time = "2026-12-11T05:17:00+09:00";
const finish = "2026-12-11T07:55:00+09:00";
const academic = "announcements-academic.json";
const scholarship = "announcements-scholarship.json";
const cafeteria = "cafeteria-menu.json";
const uisp = "announcements-uisp.json";
const execFileAsync = promisify(execFile);
const healthAt = (at: string) => ({ status: "fresh" as const, lastAttemptAt: at, lastSuccessAt: at });
const initialHealth = {
  [academic]: healthAt("2026-12-10T10:33:52+09:00"),
  [scholarship]: healthAt("2026-12-10T20:18:00+09:00"),
  [cafeteria]: healthAt("2026-12-11T05:18:00+09:00"),
  [uisp]: healthAt("2026-12-10T10:46:19+09:00"),
};

describe.runIf(process.env.SYU_NOTICE_RECOVERY_EMULATORS === "1")("notice recovery with the local Firebase adapters", () => {
  let app: App;
  let store: PublicDataStore;
  let publicFiles: Map<PublicDataFile, Buffer>;
  const ownership = { revision: 4, specialIds: ["sample-period"], regularRouteIds: [] };

  beforeAll(async () => {
    assert.equal(process.env.GCLOUD_PROJECT, project);
    assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8351");
    assert.equal(process.env.FIREBASE_STORAGE_EMULATOR_HOST, "127.0.0.1:9195");
    assert.equal(process.env.PUBLIC_DATA_STORAGE_BUCKET, bucket);
    assert.equal(process.env.FIREBASE_SERVICE_ACCOUNT, undefined);
    assert.equal(process.env.GOOGLE_APPLICATION_CREDENTIALS, undefined);
    app = initializeApp({ projectId: project, storageBucket: bucket });
    store = firebasePublicDataStore();
    publicFiles = new Map();
    for (const file of PUBLIC_DATA_FILES) {
      if (file === "student-restaurant-1.json") continue;
      publicFiles.set(file, await readFile(path.join("public", "data", file)));
    }
  });

  afterAll(async () => {
    if (app) await deleteApp(app);
  });

  async function seed(version: string, sourceHealth = initialHealth) {
    const snapshot = snapshotFromPayloads(version, null, publicFiles, sourceHealth);
    await uploadPublicSnapshot(store, snapshot.manifest, snapshot.payloads);
    const active = { manifest: snapshot.manifest, revision: 138, shuttleOwnership: ownership };
    await activePublicDataReference(getFirestore()).set(active);
    return active;
  }

  it("merges only the selected notice and success timestamp and keeps every other checksum", async () => {
    const seeded = await seed("prototype-selected");
    const started: string[] = [];
    const workingDirectories: string[] = [];
    const fixture = await mkdtemp(path.join(tmpdir(), "campus-recovery-child-"));
    const fixturePath = path.join(fixture, "write-notice.cjs");
    try {
      await writeFile(fixturePath, `require('node:fs').writeFileSync('public/data/${academic}', '[]\\n');`);
      const recovered = await recoverStoredNoticeSources({ store, now: () => new Date(time), run: async (source, directory) => {
        started.push(source.fileName);
        assert.ok(directory);
        workingDirectories.push(directory);
        return runCrawler({ ...source, command: "node", script: fixturePath }, directory);
      } });
      expect(recovered).toBe("activated");
      const active = (await store.readActive())!;
      expect(active.revision).toBe(139);
      expect(active.shuttleOwnership).toEqual(ownership);
      expect(started).toEqual([academic]);
      expect(await readPublicSnapshotBytes(store, active.manifest, academic)).toEqual(Buffer.from("[]\n"));
      for (const file of PUBLIC_DATA_FILES) {
        if (file !== academic) expect(active.manifest.files[file]?.sha256).toBe(seeded.manifest.files[file]?.sha256);
      }
      expect(active.manifest.sourceHealth).toEqual({ ...initialHealth, [academic]: healthAt(new Date(time).toISOString()) });
      expect(await recoverStoredNoticeSources({ store, now: () => new Date(time), run: async () => { throw new Error("No child should start"); } })).toBe("skipped");
      await expect(readFile(path.join(workingDirectories[0], "public", "data", academic))).rejects.toMatchObject({ code: "ENOENT" });
      expect(await readFile(path.join("public", "data", academic))).toEqual(publicFiles.get(academic));
    } finally { await rm(fixture, { recursive: true, force: true }); }
  });

  it("leaves the active snapshot intact if only one notice validates", async () => {
    const seeded = await seed("prototype-partial", { ...initialHealth, [scholarship]: initialHealth[academic] });
    const writes: string[] = [];
    const wrapped: PublicDataStore = { ...store, createObject: async (key, bytes) => { writes.push(key); await store.createObject(key, bytes); } };
    const result = await recoverStoredNoticeSources({ store: wrapped, now: () => new Date(time), run: async (source, directory) => {
      assert.ok(directory);
      await writeFile(path.join(directory, "public", "data", source.fileName), source.fileName === academic ? "[]\n" : "invalid");
      return { exitCode: 0 };
    } });
    expect(result).toBe("sources-unavailable");
    expect(writes).toEqual([]);
    expect((await store.readActive())?.manifest).toEqual(seeded.manifest);
  });

  it("does not replace a cafeteria publication that wins the Firestore CAS", async () => {
    const seeded = await seed("prototype-race");
    const sample = JSON.parse(publicFiles.get(cafeteria)!.toString());
    const competingBytes = Buffer.from(JSON.stringify({ ...sample, lastUpdated: new Date(time).toISOString() }));
    const competing = await buildPublicDataSnapshotFromActive(store, seeded, "prototype-other-publisher", new Map([[cafeteria, competingBytes]]));
    await uploadPublicSnapshot(store, competing.manifest, competing.payloads);
    const wrapped: PublicDataStore = { ...store, async compareAndSet(expected, manifest, owner, guard) {
      await activatePublicSnapshot(store, competing.manifest, seeded);
      await store.compareAndSet(expected, manifest, owner, guard);
    } };
    const result = await recoverStoredNoticeSources({ store: wrapped, now: () => new Date(time), run: writeValidFixture });
    expect(result).toBe("superseded");
    const active = (await store.readActive())!;
    expect(active.revision).toBe(139);
    expect(active.manifest.version).toBe(competing.manifest.version);
    expect(await readPublicSnapshotBytes(store, active.manifest, cafeteria)).toEqual(competingBytes);
    expect(active.manifest.files[academic]?.sha256).toBe(seeded.manifest.files[academic]?.sha256);
  });

  it("starts no second Storage write after the cutoff and leaves the old pointer", async () => {
    const seeded = await seed("prototype-storage-expiry");
    let clock = new Date(time);
    const writes: string[] = [];
    const wrapped: PublicDataStore = { ...store, async createObject(key, bytes) {
      writes.push(key);
      await store.createObject(key, bytes);
      clock = new Date(finish);
    } };
    expect(await recoverStoredNoticeSources({ store: wrapped, now: () => clock, run: writeValidFixture })).toBe("expired");
    expect(writes).toHaveLength(1);
    expect((await store.readActive())?.manifest).toEqual(seeded.manifest);
  });

  it("rechecks the cutoff inside the read-completed real Firestore transaction", async () => {
    const seeded = await seed("prototype-cas-expiry");
    let clock = new Date(time);
    let checkedInTransaction = false;
    const wrapped: PublicDataStore = { ...store, async compareAndSet(expected, manifest, owner, guard) {
      assert.ok(guard);
      await store.compareAndSet(expected, manifest, owner, () => {
        checkedInTransaction = true;
        clock = new Date(finish);
        guard();
      });
    } };
    expect(await recoverStoredNoticeSources({ store: wrapped, now: () => clock, run: writeValidFixture })).toBe("expired");
    expect(checkedInTransaction).toBe(true);
    expect(await store.readActive()).toEqual(seeded);
  });

  it("runs the recovery command against the selected Firebase project and preserves unrelated files", async () => {
    const seeded = await seed("prototype-recovery-command");
    const scratch = await mkdtemp(path.join(tmpdir(), "campus-recovery-command-"));
    const bootstrap = path.join(scratch, "bootstrap.cjs");
    const fixture = path.join(scratch, "crawler.cjs");
    const called = path.join(scratch, "calls.txt");
    const payload = [{ id: "recovered-academic-fixture", title: "복구한 시험 공지", date: "2026.12.10",
      author: "시험 학사지원팀", category: "academic", isImportant: false, isPinned: false,
      url: "https://www.syu.ac.kr/recovered-academic-fixture/" }];

    try {
      // Keep the real CLI, source selection, child-process runner and Firebase adapter in a separate process.
      await writeFile(bootstrap, `
        const fromRepo = require('node:module').createRequire(require('node:path').join(process.cwd(), 'package.json'));
        fromRepo('firebase-admin/app').initializeApp(${JSON.stringify({ projectId: project, storageBucket: bucket })});
        const adapter = fromRepo('./scripts/notice-source-recovery-storage');
        const recover = adapter.recoverStoredNoticeSources;
        adapter.recoverStoredNoticeSources = options => recover({ ...options, now: () => new Date(${JSON.stringify(time)}) });
        const childProcess = require('node:child_process');
        const spawn = childProcess.spawn;
        childProcess.spawn = (command, args, options) => {
          if (command !== 'python') throw new Error('Unexpected recovery child');
          const name = require('node:path').basename(args[1]);
          return spawn(process.execPath, [${JSON.stringify(fixture)}, name], options);
        };
      `);
      await writeFile(fixture, `
        const fs = require('node:fs');
        fs.appendFileSync(${JSON.stringify(called)}, process.argv[2] + '\\n');
        if (process.argv[2] !== 'crawl_announcements.py' || process.env.SYU_FAIL_COMMAND_FIXTURE === '1') {
          process.exitCode = 1;
        } else {
          fs.writeFileSync('public/data/${academic}', JSON.stringify(${JSON.stringify(payload)}));
        }
      `);
      // Type-check imported files without eagerly loading the whole app in each of the five CLI processes.
      const invoke = (args: string[], fail = false) => execFileAsync(process.execPath, [
        "node_modules/ts-node/dist/bin.js", "--project", "tsconfig.json", "--require", bootstrap,
        "scripts/recover-notice-sources.ts", ...args,
      ], {
        encoding: "utf8", timeout: 60_000,
        env: { ...process.env, PUBLIC_DATA_BACKEND: "firebase", TS_NODE_SCOPE: "true", TS_NODE_SCOPE_DIR: process.cwd(),
          SYU_FAIL_COMMAND_FIXTURE: fail ? "1" : "0" },
      });
      const preview = await invoke(["--project", project]);
      expect(preview.stdout).toContain('"status":"preview"');
      expect(JSON.parse(preview.stdout.trim().split("\n").at(-1)!)).toHaveProperty("files");
      expect((await store.readActive())?.revision).toBe(seeded.revision);
      await expect(invoke(["--apply", "--project", "different-demo-project"])).rejects.toMatchObject({
        code: 1, stderr: expect.stringContaining("does not match --project"),
      });
      await expect(readFile(called)).rejects.toMatchObject({ code: "ENOENT" });
      expect((await store.readActive())?.manifest.version).toBe(seeded.manifest.version);

      const apply = ["--apply", "--project", project];
      await expect(invoke(apply, true)).rejects.toMatchObject({
        code: 1, stdout: expect.stringContaining('{"status":"sources-unavailable"}'),
      });
      expect((await store.readActive())?.manifest.version).toBe(seeded.manifest.version);
      expect((await invoke(apply)).stdout).toContain('{"status":"activated"}');
      const recovered = await store.readActive();
      assert.ok(recovered);
      expect(recovered.revision).toBe(seeded.revision + 1);
      expect(recovered.shuttleOwnership).toEqual(seeded.shuttleOwnership);
      for (const file of PUBLIC_DATA_FILES) {
        if (file !== academic) expect(recovered.manifest.files[file]?.sha256).toBe(seeded.manifest.files[file]?.sha256);
      }
      const data = await readPublicSnapshotBytes(store, recovered.manifest, academic);
      expect(JSON.parse(data.toString("utf8"))).toEqual(payload);

      expect((await invoke(apply)).stdout).toContain('{"status":"skipped"}');
      expect((await store.readActive())?.manifest.version).toBe(recovered.manifest.version);
      expect((await readFile(called, "utf8")).split("\n").filter(Boolean)).toEqual([
        "crawl_announcements.py", "crawl_announcements.py",
      ]);
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  }, 5 * 60_000 + 40_000);

  it("hands the recovered Firebase version to shadow and prepares exactly one simulated dispatch", async () => {
    const seeded = await seed("prototype-push-handoff");
    const slot = dailyPushSlotForDate("2026-12-11")!;
    const pushAt = Date.parse("2026-12-11T08:00:01+09:00");
    const clock = vi.spyOn(dailyPushDefaults, "now").mockReturnValue(pushAt);
    const collection = getFirestore(app).collection("notifications_scheduled");
    const trigger = () => new Request("https://notice-recovery.invalid/api/internal/daily-notification", {
      method: "POST",
      headers: {
        "x-cloudscheduler-jobname": "isolated-shadow",
        "x-cloudscheduler-scheduletime": "2026-12-11T08:00:00+09:00",
      },
    });
    vi.stubEnv("PUBLIC_DATA_BACKEND", "firebase");
    vi.stubEnv("DAILY_PUSH_SCHEDULER_MODE", "shadow");
    vi.stubEnv("DAILY_PUSH_SCHEDULER_AUDIENCE", "https://notice-recovery.invalid/api/internal/daily-notification");
    vi.stubEnv("DAILY_PUSH_SCHEDULER_SUBJECT", "100000");
    vi.stubEnv("DAILY_PUSH_SCHEDULER_JOB", "isolated-shadow");
    schedulerIdentity.verify.mockResolvedValue(true);
    try {
      expect((await collection.get()).empty).toBe(true);
      const oldScholarship = await dailyPushDefaults.readSnapshot(scholarship);
      expect([oldScholarship.source, oldScholarship.version]).toEqual(["firebase-storage", seeded.manifest.version]);
      const before = await scheduledPush(trigger());
      expect(before.status).toBe(503);
      expect(await before.json()).toEqual({ status: "shadow-sources-unavailable", slotDate: slot.koreaDate });

      const result = await recoverStoredNoticeSources({ store, now: () => new Date(time), run: writeValidFixture });
      expect(result).toBe("activated");
      const recovered = (await store.readActive())!;
      const after = await scheduledPush(trigger());
      expect(after.status).toBe(200);
      expect(after.headers.get("cache-control")).toBe("no-store");
      expect(await after.json()).toEqual({ status: "shadow-ready", slotDate: slot.koreaDate });
      expect((await collection.get()).empty).toBe(true);

      const newAcademic = await dailyPushDefaults.readSnapshot(academic);
      expect([newAcademic.source, newAcademic.version]).toEqual(["firebase-storage", recovered.manifest.version]);
      expect(await inspectDailyPushSources(slot, { now: () => pushAt,
        readSnapshot: async file => file === academic ? newAcademic : oldScholarship })).toBeUndefined();
      expect((await inspectDailyPushSources(slot, dailyPushDefaults))?.dataVersion).toBe(recovered.manifest.version);

      const send = vi.fn(async () => "sent" as const);
      const deps: ScheduledPushDeps = {
        ...dailyPushDefaults,
        buildCopy: (stats, context) => buildDailyPushCopy(stats, context, { enabled: false }),
        store: createDailyPushStore(getFirestore(app), slot),
        send,
      };
      await Promise.all([runScheduledDailyPush(slot, deps), runScheduledDailyPush(slot, deps)]);
      expect(send).toHaveBeenCalledTimes(1);
      expect(await runScheduledDailyPush(slot, deps)).toBe("sent");
      expect(send).toHaveBeenCalledTimes(1);
      const receipts = await collection.get();
      expect(receipts.size).toBe(1);
      expect(receipts.docs[0].data()).toMatchObject({ status: "sent", dedupeKey: slot.dedupeKey,
        payload: { dataVersion: recovered.manifest.version } });
    } finally {
      clock.mockRestore();
      vi.unstubAllEnvs();
      schedulerIdentity.verify.mockReset();
    }
  });
});

async function writeValidFixture(source: Parameters<typeof runCrawler>[0], directory?: string) {
  assert.ok(directory);
  await mkdir(path.join(directory, "public", "data"), { recursive: true });
  await writeFile(path.join(directory, "public", "data", source.fileName), "[]\n");
  return { exitCode: 0 };
}
