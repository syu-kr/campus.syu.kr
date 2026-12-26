import { parseArgs } from "node:util";
import { deleteApp } from "firebase-admin/app";
import { initializeFirebaseAdmin } from "../lib/firebaseAdmin";
import { firebasePublicDataStore, publicDataBucketName, publicDataFirebaseEnabled } from "../lib/server/public-data-storage";
import { planNoticeSourceRecovery } from "./notice-source-recovery";
import { recoverStoredNoticeSources } from "./notice-source-recovery-storage";

const usage = "npm run crawl:recover-notices -- --project <firebase-project> [--apply]";

class NoticeRecoveryConfigurationError extends Error {}

async function main() {
  const { values } = parseArgs({
    options: { help: { type: "boolean" }, apply: { type: "boolean" }, project: { type: "string" } },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (!values.project) throw new NoticeRecoveryConfigurationError(usage);
  if (!publicDataFirebaseEnabled()) {
    throw new NoticeRecoveryConfigurationError("[notice-recovery] PUBLIC_DATA_BACKEND must be firebase");
  }

  const app = initializeFirebaseAdmin();
  try {
    if (app.options.projectId !== values.project) {
      throw new NoticeRecoveryConfigurationError("[notice-recovery] configured Firebase project does not match --project");
    }
    if (![`${values.project}.appspot.com`, `${values.project}.firebasestorage.app`].includes(publicDataBucketName())) {
      throw new NoticeRecoveryConfigurationError("[notice-recovery] storage bucket does not match --project");
    }
    const store = firebasePublicDataStore();
    if (!values.apply) {
      const active = await store.readActive();
      if (!active) throw new Error("No active snapshot");
      const plan = planNoticeSourceRecovery(active.manifest.sourceHealth, new Date());
      console.log(JSON.stringify({ status: "preview", files: plan?.files ?? [] }));
      return;
    }
    const status = await recoverStoredNoticeSources({ store });
    console.log(JSON.stringify({ status }));
    if (status !== "activated" && status !== "skipped") process.exitCode = 1;
  } finally {
    await deleteApp(app);
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(error instanceof NoticeRecoveryConfigurationError ? error.message : "[notice-recovery] command failed; check Firebase configuration and collection logs");
    process.exitCode = 1;
  });
}
