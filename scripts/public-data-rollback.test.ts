// @vitest-environment node
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { buildPublicDataSnapshot, composePublicDataRestore, publishPublicDataSnapshot } from "./public-data-snapshot";
import { canPublishUisp, UISP_NOTICE_FILE } from "./publish-crawl-data";
import { activatePublicSnapshot, PublicDataVersionConflict, readStoredPublicManifest, uploadPublicSnapshot, type ActivePublicData, type PublicDataStore } from "../lib/server/public-data-storage";
import type { PublicDataManifest } from "../lib/public-data-snapshot";
import type { ShuttleSpecialPeriods } from "../types/transit";

// Exercise the actual CLI guard/activation branch without loading cloud credentials.
const source = readFileSync("scripts/public-data-snapshot.ts", "utf8");
const start = source.indexOf('  const activate = value("--activate")');
const end = source.indexOf('  if (args.includes("--publish")', start);
if (start < 0 || end < 0) throw new Error("Rollback CLI branch changed; update its test boundary");
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (...args: string[]) => (...args: unknown[]) => Promise<void>;
const cliBranch = new AsyncFunction("args", "value", "store", "active", "readStoredPublicManifest", "activatePublicSnapshot", "console", "UISP_NOTICE_FILE", "canPublishUisp", "scope", "composePublicDataRestore", "randomUUID", "uploadPublicSnapshot", source.slice(start, end));

function createStore(active: ActivePublicData | null = null, objects = new Map<string, Buffer>()) {
  let writes = 0;
  let beforeCompare: (() => Promise<void>) | undefined;
  const store: PublicDataStore = {
    async readActive() { return active; },
    async readObject(key, max) { const bytes = objects.get(key); if (!bytes || bytes.length > max) throw new Error("Missing or oversized object"); return bytes; },
    async createObject(key, bytes) { if (objects.has(key)) throw new Error("Immutable object exists"); objects.set(key, bytes); },
    async compareAndSet(expected, manifest, expectedOwnershipRevision = 0) {
      const race = beforeCompare; beforeCompare = undefined;
      await race?.();
      if ((active?.revision ?? null) !== expected || (active?.shuttleOwnership?.revision ?? 0) !== expectedOwnershipRevision) throw new PublicDataVersionConflict();
      active = { ...active, manifest, revision: (expected ?? 0) + 1 }; writes++;
    },
  };
  return { store, objects, writes: () => writes, race(callback: () => Promise<void>) { beforeCompare = callback; } };
}

let fixture: Awaited<ReturnType<typeof buildPublicDataSnapshot>>;
let baseline: Awaited<ReturnType<typeof prepareRollback>>;
beforeAll(async () => {
  fixture = await buildPublicDataSnapshot("public", "rollback-a");
  baseline = await prepareRollback(false);
});

async function prepareRollback(cancelShuttle: boolean) {
  const { store, objects } = createStore();
  await uploadPublicSnapshot(store, fixture.manifest, fixture.payloads);
  await activatePublicSnapshot(store, fixture.manifest, null);
  const a = (await store.readActive())!;
  const next = await buildPublicDataSnapshot("public", "rollback-b", a, store);
  for (const file of ["phone-numbers.json", "schedules-major.json", "announcements-academic.json"] as const) {
    const bytes = Buffer.concat([next.payloads.get(file)!, Buffer.from("\n")]);
    next.payloads.set(file, bytes);
    Object.assign(next.manifest.files[file]!, { size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
  }
  let canceledId: string | undefined;
  if (cancelShuttle) {
    const file = "shuttle-special-periods.json";
    const calendar = JSON.parse(next.payloads.get(file)!.toString()) as ShuttleSpecialPeriods;
    canceledId = calendar.specialPeriods.shift()!.id;
    const bytes = Buffer.from(JSON.stringify(calendar));
    next.payloads.set(file, bytes);
    Object.assign(next.manifest.files[file]!, { size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
  }
  await uploadPublicSnapshot(store, next.manifest, next.payloads);
  await activatePublicSnapshot(store, next.manifest, a);
  const b = (await store.readActive())!;
  if (canceledId) b.shuttleOwnership = { revision: 1, specialIds: [canceledId], regularRouteIds: [] };
  return { a, b, objects };
}

async function setup(cancelShuttle = false) {
  const seed = cancelShuttle ? await prepareRollback(true) : baseline;
  // Stored payloads are read-only. Give each test its own pointers and map for new versions.
  const a = structuredClone(seed.a);
  const b = structuredClone(seed.b);
  const { store, writes, race } = createStore(b, new Map(seed.objects));
  const run = async (target: string, expected?: string, scope = "all") => {
    const args = ["--rollback", target, ...(expected === undefined ? [] : ["--expected-current", expected])];
    await cliBranch(args, (flag: string) => { const index = args.indexOf(flag); return index < 0 ? undefined : args[index + 1]; }, store, b, readStoredPublicManifest, activatePublicSnapshot, { log() {} }, UISP_NOTICE_FILE, canPublishUisp, scope, composePublicDataRestore, randomUUID, uploadPublicSnapshot);
  };
  return { store, a, b, run, writes, race };
}
function hashes(manifest: PublicDataManifest) {
  return Object.fromEntries(Object.entries(manifest.files).map(([file, entry]) => [file, entry!.sha256]));
}

describe("public data rollback CLI branch", () => {
  it.each([undefined, "stale-version"])("refuses mismatched expected-current %s without changing the pointer", async expected => {
    const test = await setup(); const writes = test.writes();
    await expect(test.run("rollback-a", expected)).rejects.toThrow("--expected-current must match");
    expect(await test.store.readActive()).toBe(test.b);
    expect(test.writes()).toBe(writes);
  });
  it("refuses an unretained version before trying to activate it", async () => {
    const test = await setup(); const writes = test.writes();
    await expect(test.run("unretained-version", "rollback-b")).rejects.toThrow("not retained");
    expect(await test.store.readActive()).toBe(test.b);
    expect(test.writes()).toBe(writes);
  });
  it("restores the full previous manifest including two independently changed files", async () => {
    const test = await setup();
    for (const file of ["phone-numbers.json", "schedules-major.json"] as const) expect(test.b.manifest.files[file]!.sha256).not.toBe(test.a.manifest.files[file]!.sha256);
    await test.run("rollback-a", "rollback-b");
    const active = (await test.store.readActive())!;
    expect(active.manifest.version).toBe("rollback-a");
    expect(hashes(active.manifest)).toEqual(hashes(test.a.manifest));
    expect(active.manifest.retainedVersions).toEqual(["rollback-a", "rollback-b"]);
    expect(active.revision).toBe(test.b.revision + 1);
  });
  it("does not overwrite a publication committed after the expected-current check", async () => {
    const test = await setup();
    const concurrent = await buildPublicDataSnapshot("public", "rollback-c", test.b, test.store);
    await uploadPublicSnapshot(test.store, concurrent.manifest, concurrent.payloads);
    test.race(() => activatePublicSnapshot(test.store, concurrent.manifest, test.b));
    const writes = test.writes();
    await expect(test.run("rollback-a", "rollback-b")).rejects.toThrow(PublicDataVersionConflict);
    expect((await test.store.readActive())!.manifest.version).toBe("rollback-c");
    expect(test.writes()).toBe(writes + 1);
  });
  it("restores the daily scope without reverting a later monthly publication", async () => {
    const test = await setup();
    await test.run("rollback-a", "rollback-b", "daily");
    const active = (await test.store.readActive())!;
    expect(active.manifest.version).toMatch(/^restore-/);
    expect(hashes(active.manifest)).toEqual({ ...hashes(test.b.manifest), "announcements-academic.json": test.a.manifest.files["announcements-academic.json"]?.sha256 });
  });
  it("restores unowned material without reviving a canceled managed shuttle period", async () => {
    const test = await setup(true);
    await test.run("rollback-a", "rollback-b");
    const active = (await test.store.readActive())!;
    const shuttle = "shuttle-special-periods.json";
    expect(active.manifest.files[shuttle]!.sha256).not.toBe(test.a.manifest.files[shuttle]!.sha256);
    expect(hashes(active.manifest)).toEqual({ ...hashes(test.a.manifest), [shuttle]: test.b.manifest.files[shuttle]?.sha256 });
    expect(active.shuttleOwnership).toEqual(test.b.shuttleOwnership);
  });
});

it("recomposes automatic reference publication after a newer admin cancellation wins CAS", async () => {
  const test = await setup();
  const admin = await buildPublicDataSnapshot("public", "cancel-wins", test.b, test.store, "reference");
  const shuttle = "shuttle-special-periods.json";
  const calendar = JSON.parse(admin.payloads.get(shuttle)!.toString()) as ShuttleSpecialPeriods;
  const canceled = calendar.specialPeriods.shift()!;
  const activeCalendar = Buffer.from(JSON.stringify(calendar));
  admin.payloads.set(shuttle, activeCalendar);
  Object.assign(admin.manifest.files[shuttle]!, { size: activeCalendar.length, sha256: createHash("sha256").update(activeCalendar).digest("hex") });
  const monthly = "phone-numbers.json";
  const latestPhone = await test.store.readObject(test.b.manifest.files[monthly]!.path, test.b.manifest.files[monthly]!.size);
  admin.payloads.set(monthly, latestPhone);
  Object.assign(admin.manifest.files[monthly]!, { size: latestPhone.length, sha256: createHash("sha256").update(latestPhone).digest("hex") });
  await uploadPublicSnapshot(test.store, admin.manifest, admin.payloads);
  test.race(async () => {
    await activatePublicSnapshot(test.store, admin.manifest, test.b);
    (await test.store.readActive())!.shuttleOwnership = { revision: 1, specialIds: [canceled.id], regularRouteIds: [] };
  });
  const before = test.writes();
  const report = await publishPublicDataSnapshot(test.store, "public", "reference", "reference-first-attempt", test.b);
  const active = (await test.store.readActive())!;
  expect(report).toMatchObject({ activated: true, previous: "cancel-wins", version: expect.stringMatching(/^retry-/) });
  expect(active.revision).toBe(test.b.revision + 2);
  expect(test.writes()).toBe(before + 2);
  expect(active.shuttleOwnership?.specialIds).toEqual([canceled.id]);
  expect(active.manifest.files[shuttle]?.sha256).toBe(admin.manifest.files[shuttle]?.sha256);
  expect(active.manifest.files[monthly]?.sha256).toBe(test.a.manifest.files[monthly]?.sha256);
  expect(active.manifest.files["announcements-academic.json"]?.sha256).toBe(test.b.manifest.files["announcements-academic.json"]?.sha256);
  expect(active.manifest.retainedVersions).not.toContain("reference-first-attempt");
}, process.platform === "win32" && !process.env.CI ? 15_000 : undefined);
