import { listPendingShuttleRequestIds, processShuttlePublication } from "../lib/server/shuttle-admin-store";

async function main() {
  const requestId = process.env.SHUTTLE_REQUEST_ID;
  if (requestId && !/^[a-f0-9]{64}$/.test(requestId)) throw new Error("Invalid shuttle publication request ID");
  const ids = requestId ? [requestId] : await listPendingShuttleRequestIds();
  for (const id of ids) {
    const request = await processShuttlePublication(id);
    console.log(JSON.stringify({ id, state: request?.state ?? "unknown" }));
    if (!request || request.state === "failed") process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Shuttle publication failed");
  process.exitCode = 1;
});
