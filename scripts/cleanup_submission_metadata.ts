import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import type { DocumentSnapshot, Firestore, QueryDocumentSnapshot } from "firebase-admin/firestore";
import { admin, initializeScriptFirestore } from "./firebase-admin";

const COLLECTIONS = ["site_inquiries", "campus_tip_suggestions"] as const;
const FIELDS = ["contact", "user_agent"] as const;
const STATUSES = ["done", "rejected"];
const PAGE_SIZE = 100;

type ReviewedSubmission = {
  path: string;
  updateTime: { seconds: number; nanoseconds: number };
};

type ReviewedSelection = { project: string; submissions: ReviewedSubmission[] };
type CleanupResult = {
  scanned: number;
  candidates: number;
  contactFields: number;
  nonemptyContacts: number;
  userAgentFields: number;
  updated: number;
  reviewedSelection?: ReviewedSelection;
};

export async function cleanupSubmissionMetadata(db: Firestore, options: {
  apply?: boolean;
  project?: string;
  selection?: unknown;
  review?: boolean;
} = {}): Promise<CleanupResult> {
  const { apply = false, project, selection, review = false } = options;
  if ((apply || review) && !project?.trim()) throw new Error("Apply and review require an explicit project.");
  const approved = apply ? validateReviewedSelection(selection, project) : undefined;
  const paths = approved ? [...approved.keys()] : selection === undefined ? undefined : validateSelection(selection);
  if (review && (apply || !paths)) throw new Error("Review requires an explicit dry-run selection.");
  const submissions: ReviewedSubmission[] | undefined = review ? [] : undefined;

  const totals = {
    scanned: 0,
    candidates: 0,
    contactFields: 0,
    nonemptyContacts: 0,
    userAgentFields: 0,
    updated: 0,
  };

  async function processPage(documents: DocumentSnapshot[]) {
    const batch = apply ? db.batch() : null;
    let updates = 0;
    for (const document of documents) {
      totals.scanned++;
      if (!STATUSES.includes(document.get("status"))) continue;
      const data = document.data();
      if (!data) continue;
      const fields = FIELDS.filter((field) => Object.hasOwn(data, field));
      if (!fields.length) continue;
      totals.candidates++;
      if (fields.includes("contact")) totals.contactFields++;
      if (typeof data.contact === "string" && data.contact.trim()) totals.nonemptyContacts++;
      if (fields.includes("user_agent")) totals.userAgentFields++;
      if (submissions || batch) {
        if (!document.updateTime) throw new Error("A selected submission has no update time.");
        const { seconds, nanoseconds } = document.updateTime;
        submissions?.push({ path: document.ref.path, updateTime: { seconds, nanoseconds } });
        // A reopened or edited submission must abort this page instead of losing its metadata.
        batch?.update(document.ref, Object.fromEntries(fields.map((field) => [
          field, admin.firestore.FieldValue.delete(),
        ])), { lastUpdateTime: document.updateTime });
        if (batch) updates++;
      }
    }
    if (batch && updates) {
      await batch.commit();
      totals.updated += updates;
    }
  }

  if (paths) {
    for (let offset = 0; offset < paths.length; offset += PAGE_SIZE) {
      const page = paths.slice(offset, offset + PAGE_SIZE);
      const refs = page.map((path) => db.doc(path));
      const documents = await db.getAll(...refs, { fieldMask: ["status", ...FIELDS] });
      const remaining = new Set(page);
      if (documents.length !== page.length || documents.some(document => !remaining.delete(document.ref.path))) {
        throw new Error("Returned submission paths differ from the selected page.");
      }
      if (approved && documents.some(document => {
        const version = approved.get(document.ref.path);
        const current = document.updateTime;
        return !version || !current || current.seconds !== version.seconds || current.nanoseconds !== version.nanoseconds;
      })) {
        throw new Error("A reviewed submission changed. Review the page again before applying.");
      }
      await processPage(documents);
    }
    return submissions && project ? { ...totals, reviewedSelection: { project, submissions } } : totals;
  }

  for (const collection of COLLECTIONS) {
    let cursor: QueryDocumentSnapshot | undefined;
    while (true) {
      let query = db.collection(collection)
        .where("status", "in", STATUSES)
        .orderBy(admin.firestore.FieldPath.documentId())
        .select("status", ...FIELDS)
        .limit(PAGE_SIZE);
      if (cursor) query = query.startAfter(cursor);
      const snapshot = await query.get();
      if (snapshot.empty) break;
      await processPage(snapshot.docs);
      cursor = snapshot.docs.at(-1);
    }
  }

  return totals;
}

function isReviewedSubmission(value: unknown): value is ReviewedSubmission {
  if (!value || typeof value !== "object" || !("path" in value) || typeof value.path !== "string" ||
      !("updateTime" in value) || !value.updateTime || typeof value.updateTime !== "object") return false;
  const updateTime = value.updateTime;
  return "seconds" in updateTime && typeof updateTime.seconds === "number" && Number.isSafeInteger(updateTime.seconds) &&
    "nanoseconds" in updateTime && typeof updateTime.nanoseconds === "number" &&
    Number.isInteger(updateTime.nanoseconds) && updateTime.nanoseconds >= 0 && updateTime.nanoseconds < 1_000_000_000;
}

function validateReviewedSelection(value: unknown, project: string | undefined) {
  if (!value || typeof value !== "object" || !("project" in value) || value.project !== project ||
      !("submissions" in value) || !Array.isArray(value.submissions) ||
      !value.submissions.every(isReviewedSubmission)) {
    throw new Error("Apply requires a reviewed selection with exact versions for this project.");
  }
  const submissions: ReviewedSubmission[] = value.submissions;
  validateSelection(submissions.map(submission => submission.path));
  return new Map(submissions.map(submission => [submission.path, submission.updateTime]));
}

function validateSelection(selection: unknown): string[] {
  if (!Array.isArray(selection) || !selection.length) throw new Error("Provide a nonempty selection.");
  const paths = new Set<string>();
  for (const path of selection) {
    if (typeof path !== "string") throw new Error("Invalid submission path.");
    const [collection, id, ...extra] = path.split("/");
    if (!COLLECTIONS.some((allowed) => allowed === collection) || extra.length ||
        !id || /[\s\p{Cc}]/u.test(id) || id === "." || id === ".." || /^__.*__$/.test(id) || Buffer.byteLength(id) > 1500 ||
        paths.has(path)) {
      throw new Error("Invalid or repeated submission path.");
    }
    paths.add(path);
  }
  return [...paths];
}

function privateReviewPath(file: string) {
  // Resolve the parent before creating the file so symlinks cannot redirect it into the checkout.
  const directory = realpathSync(dirname(resolve(file)));
  const fromRoot = relative(realpathSync(resolve(__dirname, "..")), directory);
  if (!isAbsolute(fromRoot) && fromRoot !== ".." && !fromRoot.startsWith(`..${sep}`)) {
    throw new Error("Save the review file outside the repository.");
  }
  return join(directory, basename(file));
}

export function readCleanupOptions(args: string[]) {
  const { values, tokens } = parseArgs({
    args,
    options: {
      "dry-run": { type: "boolean" },
      apply: { type: "boolean" },
      project: { type: "string" },
      selection: { type: "string" },
      "review-output": { type: "string" },
    },
    tokens: true,
  });
  const flags = tokens.flatMap((token) => token.kind === "option" ? [token.name] : []);
  const { apply = false, project, selection, "review-output": reviewOutput } = values;
  if (new Set(flags).size !== flags.length || (apply && values["dry-run"]) ||
      (apply && (!project || !selection)) || (project !== undefined && !project.trim()) ||
      (selection !== undefined && (!selection.trim() || !project)) ||
      (reviewOutput !== undefined && (!reviewOutput.trim() || !values["dry-run"] || !selection))) {
    throw new Error("Apply requires an explicit project and selection file.");
  }
  return { apply, project, selection, reviewOutput: reviewOutput && privateReviewPath(reviewOutput) };
}

export async function runCleanup(args: string[], connect = initializeScriptFirestore) {
  const { apply, project, selection, reviewOutput } = readCleanupOptions(args);
  const selected = selection === undefined ? undefined : JSON.parse(readFileSync(selection, "utf8"));
  const db = await connect(project);
  const result = await cleanupSubmissionMetadata(db, { apply, project, selection: selected, review: reviewOutput !== undefined });
  const { reviewedSelection, ...totals } = result;
  if (reviewOutput !== undefined) {
    writeFileSync(reviewOutput, JSON.stringify(reviewedSelection) + "\n", { encoding: "utf8", flag: "wx", mode: 0o600 });
  }
  console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", ...totals }));
}

if (typeof require !== "undefined" && require.main === module) {
  runCleanup(process.argv.slice(2)).catch(() => {
    console.error("Submission metadata cleanup failed. Earlier pages may have committed; review configuration and concurrent edits, then repeat the dry-run. No document identifiers or contents are printed.");
    process.exitCode = 1;
  });
}
