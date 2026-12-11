import { initializeFirebaseAdmin } from "@/lib/firebaseAdmin";
import { verifySchedulerOidc } from "@/lib/server/scheduler-oidc";
import {
  isShuttlePublicationOutboxId,
  processShuttlePublicationDispatch,
  reconcileShuttlePublicationDispatches,
  SHUTTLE_PUBLICATION_OUTBOX,
  shuttlePublicationDispatchEnabled,
} from "@/lib/server/shuttle-publication-dispatch";
import { createShuttleGitHubDispatcher } from "@/lib/server/shuttle-publication-github";
import { isShuttleStagingProject } from "@/lib/server/shuttle-publication-staging";

export const runtime = "nodejs";
export const maxDuration = 45;

function reportDispatchWarning({ queueWaitMs, exhaustedNow }: { queueWaitMs?: number; exhaustedNow?: boolean }) {
  if (queueWaitMs !== undefined) console.warn("[shuttle-publication-dispatch] queue-delayed", { queueWaitMs });
  if (exhaustedNow) console.error("[shuttle-publication-dispatch] attempts-exhausted");
}

export async function POST(request: Request) {
  if (!shuttlePublicationDispatchEnabled()) {
    return Response.json({ code: "DISPATCH_DISABLED" }, { status: 404 });
  }

  const eventType = request.headers.get("ce-type");
  const schedulerJob = request.headers.get("x-cloudscheduler-jobname");
  const eventDelivery = eventType !== null;
  if (eventDelivery === (schedulerJob !== null)) {
    return Response.json({ code: "INVALID_TRIGGER" }, { status: 400 });
  }

  const project = process.env.SHUTTLE_DISPATCH_FIREBASE_PROJECT;
  const target = process.env.SHUTTLE_DISPATCH_TARGET;
  const audience = process.env.SHUTTLE_DISPATCH_OIDC_AUDIENCE;
  const subject = eventDelivery
    ? process.env.SHUTTLE_DISPATCH_EVENT_SUBJECT
    : process.env.SHUTTLE_DISPATCH_RECONCILE_SUBJECT;
  if (!project || !audience || !subject || (target !== "production" && target !== "staging")) {
    return Response.json({ code: "DISPATCH_UNCONFIGURED" }, { status: 503 });
  }
  if (!(await verifySchedulerOidc(request, { audience, subject }))) {
    return Response.json({ code: "INVALID_IDENTITY" }, { status: 401 });
  }

  let outboxId: string | undefined;
  if (eventDelivery) {
    const documentPrefix = `documents/${SHUTTLE_PUBLICATION_OUTBOX}/`;
    const document = request.headers.get("ce-subject");
    if (
      eventType !== "google.cloud.firestore.document.v1.created" ||
      request.headers.get("ce-specversion") !== "1.0" ||
      request.headers.get("ce-source") !== `//firestore.googleapis.com/projects/${project}/databases/(default)` ||
      !document?.startsWith(documentPrefix)
    ) {
      return Response.json({ code: "INVALID_EVENT" }, { status: 400 });
    }
    outboxId = document.slice(documentPrefix.length);
    if (!isShuttlePublicationOutboxId(outboxId)) {
      return Response.json({ code: "INVALID_OUTBOX_ID" }, { status: 400 });
    }
  } else if (schedulerJob !== process.env.SHUTTLE_DISPATCH_RECONCILE_JOB) {
    return Response.json({ code: "INVALID_RECONCILE_JOB" }, { status: 400 });
  }

  try {
    const localDemo = project.startsWith("demo-") &&
      /^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? "");
    const stagingProject = isShuttleStagingProject(project) || localDemo;
    if (initializeFirebaseAdmin().options.projectId !== project ||
        (target === "staging") !== stagingProject) {
      return Response.json({ code: "DISPATCH_FIREBASE_MISMATCH" }, { status: 503 });
    }
    const dispatch = createShuttleGitHubDispatcher();
    if (outboxId) {
      const result = await processShuttlePublicationDispatch(outboxId, dispatch);
      reportDispatchWarning(result);
      console.info("[shuttle-publication-dispatch] event", { outboxId, ...result });
      return Response.json(result);
    }

    const result = await reconcileShuttlePublicationDispatches(dispatch);
    result.results.forEach(reportDispatchWarning);
    if (result.scanned || result.failed) console.info("[shuttle-publication-dispatch] reconcile", result);
    return Response.json(result, { status: result.failed === 0 ? 200 : 503 });
  } catch {
    console.error("[shuttle-publication-dispatch] Relay or reconciliation unavailable");
    return Response.json({ code: "DISPATCH_UNAVAILABLE" }, { status: 503 });
  }
}
