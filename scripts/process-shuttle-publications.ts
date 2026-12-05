import { initializeFirebaseAdmin } from "../lib/firebaseAdmin";
import { listPendingShuttleRequestIds, processShuttlePublication, readPublicShuttleScheduleVersion } from "../lib/server/shuttle-admin-store";
import { isShuttleStagingProject } from "../lib/server/shuttle-publication-staging";

function stagingOrigin() {
  if (process.env.SHUTTLE_PUBLICATION_STAGING !== "1") return;
  const { GITHUB_REPOSITORY, PUBLIC_DATA_STORAGE_BUCKET,
    SHUTTLE_STAGING_FIREBASE_PROJECT, SHUTTLE_STAGING_PUBLIC_ORIGIN } = process.env;
  if (!GITHUB_REPOSITORY || GITHUB_REPOSITORY.toLowerCase() === "syu-kr/campus.syu.kr"
    || !isShuttleStagingProject(SHUTTLE_STAGING_FIREBASE_PROJECT)
    || ![`${SHUTTLE_STAGING_FIREBASE_PROJECT}.appspot.com`, `${SHUTTLE_STAGING_FIREBASE_PROJECT}.firebasestorage.app`].includes(PUBLIC_DATA_STORAGE_BUCKET ?? "")) {
    throw new Error("Invalid staging shuttle worker Firebase isolation");
  }
  let project: string | undefined;
  try { project = initializeFirebaseAdmin().options.projectId; }
  catch { throw new Error("Invalid staging shuttle worker Firebase credential"); }
  if (project !== SHUTTLE_STAGING_FIREBASE_PROJECT) throw new Error("Invalid staging shuttle worker Firebase isolation");
  const origin = new URL(SHUTTLE_STAGING_PUBLIC_ORIGIN ?? "");
  if (origin.protocol !== "https:" || origin.username || origin.password || origin.port
    || origin.pathname !== "/" || origin.search || origin.hash
    || /(^|\.)campus\.syu\.kr\.?$/i.test(origin.hostname)) throw new Error("Invalid staging shuttle public origin");
  return origin.origin;
}

async function main() {
  const origin = stagingOrigin();
  const requestId = process.env.SHUTTLE_REQUEST_ID;
  if (requestId && !/^[a-f0-9]{64}$/.test(requestId)) throw new Error("Invalid shuttle publication request ID");
  const ids = requestId ? [requestId] : await listPendingShuttleRequestIds();
  console.log(JSON.stringify({ event: "shuttle-publication-scan", trigger: requestId ? "request" : "queue", selected: ids.length }));
  for (const id of ids) {
    const startedAt = Date.now();
    const request = await processShuttlePublication(id, origin ? () => readPublicShuttleScheduleVersion(origin) : undefined,
      stage => console.log(JSON.stringify({ event: "shuttle-publication-stage", id, stage, workerElapsedMs: Date.now() - startedAt })));
    console.log(JSON.stringify({
      event: "shuttle-publication-result", id, state: request?.state ?? "unknown", workerElapsedMs: Date.now() - startedAt,
      requestAgeMs: request ? Math.max(0, Date.now() - Date.parse(request.createdAt)) : undefined,
    }));
    if (!request || request.state === "failed") process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Shuttle publication failed");
  process.exitCode = 1;
});
