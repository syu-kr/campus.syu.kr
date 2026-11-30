import { createHash, randomUUID } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { DAILY_CRAWL_DATA_FILES, validateCrawlDataVersion } from "../lib/crawl-data-contract";
import { canPublishUisp, readHealthCache, UISP_NOTICE_FILE, writeHealthCache } from "./publish-crawl-data";
import { PUBLIC_DATA_FILES, REFERENCE_DATA_FILES, publicDataMaxBytes, validatePublicData, type PublicDataFile, type PublicDataManifest } from "../lib/public-data-snapshot";
import { activatePublicSnapshot, buildPublicDataSnapshotFromActive, firebasePublicDataStore, PublicDataVersionConflict, readPublicSnapshotBytes, readPublicSnapshotFile, readStoredPublicManifest, snapshotFromPayloads, uploadPublicSnapshot, type ActivePublicData, type PublicDataStore } from "../lib/server/public-data-storage";
import { ownershipAppliesToFile, preserveOwnedShuttlePayload } from "../lib/server/shuttle-ownership";

const scopes = ["all", "daily", "monthly", "reference", "student-restaurant"] as const;
type Scope = typeof scopes[number];
function isScope(value: string): value is Scope { return (scopes as readonly string[]).includes(value); }
const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
function belongs(file: PublicDataFile, scope: Scope) {
  return scope === "all" || scope === "daily" && (DAILY_CRAWL_DATA_FILES as readonly string[]).includes(file) || scope === "reference" && (REFERENCE_DATA_FILES as readonly string[]).includes(file) || scope === "monthly" && ["phone-numbers.json", "schedules-major.json"].includes(file) || scope === "student-restaurant" && file === "student-restaurant-1.json";
}
async function readLocalPublicData(directory: string, file: PublicDataFile) {
  const candidates = file === "student-restaurant-1.json" ? [publicDataLocalPath(directory, file), path.join(directory, "data", file)] : [publicDataLocalPath(directory, file)];
  for (const candidate of candidates) {
    try { return await readFile(candidate); }
    catch (error) { if (!(typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT")) throw error; }
  }
}
export function publicDataLocalPath(directory: string, file: PublicDataFile) { return path.join(directory, file === "student-restaurant-1.json" ? "cafeteria" : "data", file); }

async function publicationHealth(directory: string, scope: Scope, previous?: PublicDataManifest) {
  const previousHealth = previous?.sourceHealth ?? {};
  if (!belongs(UISP_NOTICE_FILE, scope)) return previousHealth;
  return readHealthCache(path.join(directory, "..", ".cache", "crawl-data-health.json"), previousHealth);
}

function validatePayload(file: PublicDataFile, bytes: Buffer | undefined): asserts bytes is Buffer {
  if (!bytes) throw new Error(`Missing public data: ${file}`);
  if (bytes.length > publicDataMaxBytes(file)) throw new Error(`Public data exceeds size limit: ${file}`);
  validatePublicData(file, JSON.parse(bytes.toString("utf8")));
}

async function applyShuttleOwnership(file: PublicDataFile, bytes: Buffer, active?: ActivePublicData | null, store?: PublicDataStore) {
  if (!active?.shuttleOwnership || !ownershipAppliesToFile(file, active.shuttleOwnership)) return bytes;
  if (!store) throw new Error("A remote store is required to preserve managed shuttle schedules");
  validatePayload(file, bytes);
  return preserveOwnedShuttlePayload(file, bytes, await readPublicSnapshotBytes(store, active.manifest, file), active.shuttleOwnership);
}

export async function ownedPublicDataUnchanged(directory: string, scope: Scope, active: ActivePublicData, store?: PublicDataStore) {
  const health = await publicationHealth(directory, scope, active.manifest);
  const publishUisp = canPublishUisp(Boolean(active.manifest.files[UISP_NOTICE_FILE]), health[UISP_NOTICE_FILE]);
  for (const file of PUBLIC_DATA_FILES.filter(file => belongs(file, scope))) {
    if (file === UISP_NOTICE_FILE && !publishUisp) continue;
    const bytes = await readLocalPublicData(directory, file);
    if (!bytes && file === "student-restaurant-1.json") continue;
    validatePayload(file, bytes);
    if (hash(await applyShuttleOwnership(file, bytes, active, store)) !== active.manifest.files[file]?.sha256) return false;
  }
  if (scope === "all" || scope === "daily") {
    if (DAILY_CRAWL_DATA_FILES.some(file => (file !== UISP_NOTICE_FILE || publishUisp) &&
      JSON.stringify(health[file]) !== JSON.stringify(active.manifest.sourceHealth[file]))) return false;
  }
  return true;
}
export async function buildPublicDataSnapshot(directory: string, version: string, previous: ActivePublicData | null = null, store?: PublicDataStore, scope: Scope = "all") {
  validateCrawlDataVersion(version);
  const payloads = new Map<PublicDataFile, Buffer>();
  const sourceHealth = { ...await publicationHealth(directory, scope, previous?.manifest) };
  const publishUisp = belongs(UISP_NOTICE_FILE, scope) &&
    canPublishUisp(Boolean(previous?.manifest.files[UISP_NOTICE_FILE]), sourceHealth[UISP_NOTICE_FILE]);
  if (!publishUisp) {
    const previousHealth = previous?.manifest.files[UISP_NOTICE_FILE] && previous.manifest.sourceHealth[UISP_NOTICE_FILE];
    if (previousHealth) sourceHealth[UISP_NOTICE_FILE] = previousHealth;
    else delete sourceHealth[UISP_NOTICE_FILE];
  }
  for (const file of PUBLIC_DATA_FILES) {
    const entry = previous?.manifest.files[file];
    if (file === UISP_NOTICE_FILE && !publishUisp && !entry) continue;
    let bytes: Buffer;
    if (entry && (!belongs(file, scope) || (file === UISP_NOTICE_FILE && !publishUisp))) {
      if (!store) throw new Error("A remote store is required to preserve existing public data");
      bytes = await readPublicSnapshotBytes(store, previous!.manifest, file);
    } else {
      let local: Buffer | undefined = await readLocalPublicData(directory, file);
      if (!local && file === "student-restaurant-1.json") {
        const entry = previous?.manifest.files[file];
        if (!entry) continue;
        if (!store) throw new Error("A remote store is required to preserve the cafeteria menu");
        local = await store.readObject(entry.path, publicDataMaxBytes(file));
        if (local.length !== entry.size || hash(local) !== entry.sha256) throw new Error("Previous cafeteria menu failed integrity");
      }
      if (!local) throw new Error(`Missing public data: ${file}`);
      bytes = await applyShuttleOwnership(file, local, previous, store);
    }
    payloads.set(file, bytes);
  }
  return snapshotFromPayloads(version, previous, payloads, sourceHealth);
}
export function samePublicDataContents(a: PublicDataManifest, b: PublicDataManifest) {
  return PUBLIC_DATA_FILES.every(file => a.files[file]?.sha256 === b.files[file]?.sha256) && JSON.stringify(a.sourceHealth) === JSON.stringify(b.sourceHealth);
}

export async function composePublicDataRestore(store: PublicDataStore, active: ActivePublicData, target: PublicDataManifest, scope: Scope, version: string) {
  const overrides = new Map<PublicDataFile, Buffer | null>();
  for (const file of PUBLIC_DATA_FILES.filter(file => belongs(file, scope))) {
    const bytes = target.files[file] ? await readPublicSnapshotBytes(store, target, file) : null;
    overrides.set(file, bytes ? await applyShuttleOwnership(file, bytes, active, store) : null);
  }
  const health = { ...active.manifest.sourceHealth };
  for (const file of DAILY_CRAWL_DATA_FILES.filter(file => belongs(file, scope))) {
    if (target.sourceHealth[file]) health[file] = target.sourceHealth[file];
    else delete health[file];
  }
  return buildPublicDataSnapshotFromActive(store, active, version, overrides, health);
}

function snapshotReport(snapshot: Awaited<ReturnType<typeof buildPublicDataSnapshot>>, active: ActivePublicData | null, dryRun: boolean) {
  return {
    dryRun, files: snapshot.payloads.size, bytes: [...snapshot.payloads.values()].reduce((total, bytes) => total + bytes.length, 0),
    version: snapshot.manifest.version, previous: active?.manifest.version ?? null,
    changed: !active || !samePublicDataContents(active.manifest, snapshot.manifest),
    entries: Object.fromEntries(Object.entries(snapshot.manifest.files).map(([file, entry]) => [file, { sha256: entry!.sha256, size: entry!.size }])),
  };
}

export async function publishPublicDataSnapshot(store: PublicDataStore, directory: string, scope: Scope, version: string, initial: ActivePublicData | null) {
  let active = initial;
  for (let attempt = 0; ; attempt++) {
    if (active && await ownedPublicDataUnchanged(directory, scope, active, store)) {
      return { dryRun: false, changed: false, activated: false, version: active.manifest.version, files: Object.keys(active.manifest.files).length };
    }
    const snapshot = await buildPublicDataSnapshot(directory, attempt === 0 ? version : `retry-${randomUUID()}`, active, store, scope);
    const report = snapshotReport(snapshot, active, false);
    if (!report.changed) return { ...report, activated: false };
    await uploadPublicSnapshot(store, snapshot.manifest, snapshot.payloads);
    try {
      await activatePublicSnapshot(store, snapshot.manifest, active);
      return { ...report, activated: true };
    } catch (error) {
      if (!(error instanceof PublicDataVersionConflict) || attempt >= 2) throw error;
      active = await store.readActive();
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const modes = ["--dry-run", "--upload", "--publish", "--activate", "--rollback", "--verify", "--inspect", "--pull-current"];
  if (modes.filter(mode => args.includes(mode)).length > 1) throw new Error("Choose exactly one public data operation");
  const value = (flag: string) => { const index = args.indexOf(flag); if (index < 0) return undefined; const result = args[index + 1]; if (!result || result.startsWith("--")) throw new Error(`Missing value for ${flag}`); return result; };
  const directory = path.resolve(value("--source-dir") ?? "public");
  const scope = value("--scope") ?? "all";
  if (!isScope(scope)) throw new Error("Invalid public data scope");
  const apply = args.includes("--upload") || args.includes("--publish") || args.includes("--activate") || args.includes("--rollback") || args.includes("--pull-current");
  const remote = apply || args.includes("--verify") || args.includes("--inspect") || args.includes("--read-remote");
  const store = remote ? firebasePublicDataStore() : undefined;
  const active = store ? await store.readActive() : null;
  if (args.includes("--inspect")) { console.log(JSON.stringify({ version: active?.manifest.version ?? null, revision: active?.revision ?? null, files: active ? Object.keys(active.manifest.files).length : 0, retainedVersions: active?.manifest.retainedVersions ?? [] })); return; }
  if (args.includes("--verify")) {
    if (!active || !store) throw new Error("No active public snapshot");
    for (const file of Object.keys(active.manifest.files) as PublicDataFile[]) await readPublicSnapshotFile(store, active.manifest, file);
    console.log(JSON.stringify({ verified: true, version: active.manifest.version, files: Object.keys(active.manifest.files).length })); return;
  }
  if (args.includes("--pull-current")) {
    if (!active || !store) throw new Error("No active public snapshot");
    const payloads = new Map<string, Buffer>();
    for (const file of Object.keys(active.manifest.files) as PublicDataFile[]) {
      await readPublicSnapshotFile(store, active.manifest, file);
      payloads.set(file, await store.readObject(active.manifest.files[file]!.path, publicDataMaxBytes(file)));
    }
    for (const [file, bytes] of payloads) { const target = publicDataLocalPath(directory, file as PublicDataFile); await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, bytes); }
    await writeHealthCache(path.join(directory, "..", ".cache", "crawl-data-health.json"), active.manifest.sourceHealth);
    console.log(JSON.stringify({ restored: true, version: active.manifest.version, files: payloads.size })); return;
  }
  const activate = value("--activate") ?? value("--rollback");
  if (activate) {
    if (!store) throw new Error("Public data store required");
    const expected = value("--expected-current");
    if (expected === undefined || expected !== (active?.manifest.version ?? "none")) throw new Error("--expected-current must match the active version (or none)");
    if (args.includes("--rollback") && !active?.manifest.retainedVersions.includes(activate)) throw new Error("Rollback version is not retained");
    const manifest = await readStoredPublicManifest(store, activate);
    if (manifest.files[UISP_NOTICE_FILE] && !active?.manifest.files[UISP_NOTICE_FILE] &&
        !canPublishUisp(false, manifest.sourceHealth[UISP_NOTICE_FILE])) {
      throw new Error("UISP activation requires PUBLIC_UISP_ENABLED and a verified successful crawl.");
    }
    if (active && (scope !== "all" || active.shuttleOwnership)) {
      const snapshot = await composePublicDataRestore(store, active, manifest, scope, `restore-${randomUUID()}`);
      await uploadPublicSnapshot(store, snapshot.manifest, snapshot.payloads);
      await activatePublicSnapshot(store, snapshot.manifest, active);
      console.log(JSON.stringify({ activated: true, version: snapshot.manifest.version, target: activate, previous: expected })); return;
    }
    manifest.retainedVersions = [activate, ...(active?.manifest.retainedVersions ?? []).filter(version => version !== activate)].slice(0, 7);
    await activatePublicSnapshot(store, manifest, active);
    console.log(JSON.stringify({ activated: true, version: activate, previous: expected })); return;
  }
  const version = value("--version") ?? `snapshot-${new Date().toISOString().replace(/[-:.]/g, "")}`;
  if (args.includes("--publish")) {
    if (!store) throw new Error("Public data store required");
    console.log(JSON.stringify(await publishPublicDataSnapshot(store, directory, scope, version, active))); return;
  }
  if (!apply) validatePayload(UISP_NOTICE_FILE, await readLocalPublicData(directory, UISP_NOTICE_FILE));
  const snapshot = await buildPublicDataSnapshot(directory, version, active, store, scope);
  const report = snapshotReport(snapshot, active, !apply);
  if (apply && report.changed) {
    if (!store) throw new Error("Public data store required");
    await uploadPublicSnapshot(store, snapshot.manifest, snapshot.payloads);
  }
  console.log(JSON.stringify({ ...report, activated: false }));
}
if (require.main === module) main().catch(error => { console.error(error instanceof Error ? error.message : "Public data operation failed"); process.exitCode = 1; });
