import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { PublicDataFile } from "../lib/public-data-snapshot";
import {
  activatePublicSnapshot, buildPublicDataSnapshotFromActive, PublicDataVersionConflict,
  readPublicSnapshotBytes, uploadPublicSnapshot, type ActivePublicData, type PublicDataStore,
} from "../lib/server/public-data-storage";
import { recoverNoticeSources } from "./notice-source-recovery";
import { runCrawler, runDailyCrawl } from "./run-daily-crawl";

class NoticeRecoveryExpired extends Error {}

export async function recoverStoredNoticeSources(options: {
  store: PublicDataStore;
  now?: () => Date;
  run?: typeof runCrawler;
}) {
  const { store, run = runCrawler, now = () => new Date() } = options;
  let baseline: ActivePublicData | undefined;
  let scratch: string | undefined;
  try {
    return await recoverNoticeSources({
      now,
      async read() {
        const active = await store.readActive();
        if (!active) throw new Error("Notice recovery requires an active public snapshot");
        baseline ??= active;
        return { revision: active.revision, health: active.manifest.sourceHealth };
      },
      async collect(files, shouldStart) {
        if (!baseline) throw new Error("Notice recovery has no initial snapshot");
        scratch = await mkdtemp(path.join(tmpdir(), "campus-notice-recovery-"));
        const dataDir = path.join(scratch, "public", "data");
        const healthPath = path.join(scratch, "health.json");
        await mkdir(dataDir, { recursive: true });
        for (const file of files) {
          await writeFile(path.join(dataDir, file), await readPublicSnapshotBytes(store, baseline.manifest, file));
        }
        await writeFile(healthPath, JSON.stringify({ files: baseline.manifest.sourceHealth }));
        const workingDirectory = scratch;
        return runDailyCrawl({ dataDir, healthPath, now, recovery: { files, shouldStart }, run: source => run(source, workingDirectory) });
      },
      async activate({ expectedRevision, files, finishBy, health }) {
        if (!scratch || !baseline || baseline.revision !== expectedRevision) return false;
        const ensureOpen = () => {
          if (!(now().getTime() < finishBy)) throw new NoticeRecoveryExpired();
        };
        ensureOpen();
        const overrides = new Map<PublicDataFile, Buffer>();
        const sourceHealth = { ...baseline.manifest.sourceHealth };
        for (const file of files) {
          overrides.set(file, await readFile(path.join(scratch, "public", "data", file)));
          sourceHealth[file] = health[file];
        }
        const snapshot = await buildPublicDataSnapshotFromActive(store, baseline, `notice-recovery-${randomUUID()}`, overrides, sourceHealth);
        const guardedStore: PublicDataStore = {
          ...store,
          async createObject(key, bytes) {
            ensureOpen();
            await store.createObject(key, bytes);
          },
        };
        ensureOpen();
        try {
          await uploadPublicSnapshot(guardedStore, snapshot.manifest, snapshot.payloads);
          await activatePublicSnapshot(guardedStore, snapshot.manifest, baseline, ensureOpen);
          return true;
        } catch (error) {
          if (error instanceof PublicDataVersionConflict) return false;
          throw error;
        }
      },
    });
  } catch (error) {
    if (error instanceof NoticeRecoveryExpired) return "expired" as const;
    throw error;
  } finally {
    if (scratch) await rm(scratch, { recursive: true, force: true });
  }
}
