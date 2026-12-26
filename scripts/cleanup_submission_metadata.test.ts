// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanupSubmissionMetadata, readCleanupOptions, runCleanup } from "./cleanup_submission_metadata";

type RecordData = { collection: string; id: string; data: Record<string, unknown>; noVersion?: boolean; version?: number };

function fixture(records: RecordData[]) {
  const update = vi.fn();
  const commit = vi.fn(async () => undefined);
  const batch = vi.fn(() => ({ update, commit }));
  const selects: string[][] = [];
  const filters: unknown[][] = [];
  const cursors: string[] = [];
  const doc = (path: string) => ({ path });
  function snapshot(record: RecordData | undefined, path: string, fields: string[]) {
    const data = record && Object.fromEntries(fields.filter((field) => Object.hasOwn(record.data, field))
      .map((field) => [field, record.data[field]]));
    return {
      id: path.split("/").at(-1), ref: doc(path),
      updateTime: record && !record.noVersion ? Timestamp.fromMillis(record.version ?? 1) : undefined,
      data: () => data, get: (field: string) => data?.[field],
    };
  }
  const getAll = vi.fn(async (...parameters: { path?: string; fieldMask?: string[] }[]) => {
    const fields = parameters.pop()!.fieldMask!;
    return parameters.map(({ path }) => snapshot(records.find((record) => path === `${record.collection}/${record.id}`), path!, fields));
  });
  const db = {
    batch,
    doc,
    getAll,
    collection: (name: string) => {
      let after = "", fields: string[] = [], statuses: string[] = [], limit = 0;
      const query = {
        where: (field: string, operator: string, value: string[]) => {
          filters.push([field, operator, value]); statuses = value; return query;
        },
        orderBy: () => query,
        select: (...value: string[]) => { fields = value; selects.push(value); return query; },
        limit: (value: number) => { limit = value; return query; },
        startAfter: (doc: { id: string }) => { after = doc.id; cursors.push(after); return query; },
        get: async () => {
          const docs = records.filter((record) => record.collection === name && record.id > after && statuses.includes(String(record.data.status)))
            .sort((a, b) => a.id.localeCompare(b.id)).slice(0, limit)
            .map((record) => snapshot(record, `${name}/${record.id}`, fields));
          return { empty: docs.length === 0, docs };
        },
      };
      return query;
    },
  } as unknown as Firestore;
  return { db, batch, update, commit, selects, filters, cursors, getAll, snapshot };
}

const record = (id: string, status: string, fields: Record<string, unknown> = {}, collection = "site_inquiries"): RecordData => ({ collection, id, data: { status, ...fields } });
const inquiryPaths = (...ids: string[]) => ids.map((id) => `site_inquiries/${id}`);
const projectId = "demo-fixture";
const review = (paths: string[], updateTime = { seconds: 0, nanoseconds: 1_000_000 }) => ({
  project: projectId,
  submissions: paths.map(path => ({ path, updateTime })),
});

describe("manual closed submission metadata cleanup", () => {
  afterEach(() => vi.restoreAllMocks());

  it("defaults to dry-run, reads only dedicated fields and never prints identifiers or content", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const f = fixture([
      record("private-id", "done", { contact: "private@example.test", user_agent: "private-browser", message: "original private body" }),
      record("tip-id", "rejected", { contact: "", user_agent: "browser" }, "campus_tip_suggestions"),
      record("open-id", "pending", { contact: "keep@example.test" }),
    ]);
    expect(await cleanupSubmissionMetadata(f.db)).toEqual({ scanned: 2, candidates: 2, contactFields: 2, nonemptyContacts: 1, userAgentFields: 2, updated: 0 });
    expect(f.batch).not.toHaveBeenCalled();
    expect(f.selects.every((fields) => fields.join() === "status,contact,user_agent")).toBe(true);
    expect(f.filters.every((filter) => JSON.stringify(filter) === JSON.stringify(["status", "in", ["done", "rejected"]]))).toBe(true);
    expect(log).not.toHaveBeenCalled();
  });

  it("applies only present dedicated fields with update-time guards, including null and empty values", async () => {
    const f = fixture([
      record("a", "done", { contact: null, message: "keep original", ai_classification: { summary: "keep AI" } }),
      record("b", "rejected", { contact: "", user_agent: "browser" }),
      record("c", "done"),
      record("d", "accepted", { contact: "keep" }),
      record("not-reviewed", "done", { contact: "keep" }),
    ]);
    const selection = inquiryPaths("a", "b", "c", "d", "missing");
    const result = await cleanupSubmissionMetadata(f.db, { project: projectId, selection, review: true });
    expect(result).toEqual({
      scanned: 5, candidates: 2, contactFields: 2, nonemptyContacts: 0, userAgentFields: 1, updated: 0,
      reviewedSelection: review(inquiryPaths("a", "b")),
    });
    expect(f.batch).not.toHaveBeenCalled();
    expect(await cleanupSubmissionMetadata(f.db, { apply: true, project: projectId, selection: result.reviewedSelection }))
      .toEqual({ scanned: 2, candidates: 2, contactFields: 2, nonemptyContacts: 0, userAgentFields: 1, updated: 2 });
    expect(f.commit).toHaveBeenCalledTimes(1);
    expect(f.update).toHaveBeenCalledTimes(2);
    expect(f.getAll.mock.calls).toEqual([selection, inquiryPaths("a", "b")].map(paths => [
      ...paths.map(path => ({ path })), { fieldMask: ["status", "contact", "user_agent"] },
    ]));
    for (const [ref, changes, precondition] of f.update.mock.calls) {
      expect(ref.path).toMatch(/^site_inquiries\/[ab]$/);
      expect(changes).toEqual(ref.path.endsWith("/a")
        ? { contact: FieldValue.delete() }
        : { contact: FieldValue.delete(), user_agent: FieldValue.delete() });
      expect(precondition).toEqual({ lastUpdateTime: Timestamp.fromMillis(1) });
    }
  });

  it("paginates and does not write pages without remaining metadata", async () => {
    const ids = Array.from({ length: 101 }, (_, index) => String(index).padStart(3, "0"));
    const f = fixture(ids.map((id) => record(id, "done", id === "100" ? {} : { user_agent: "browser" })));
    expect(await cleanupSubmissionMetadata(f.db)).toMatchObject({ scanned: 101, candidates: 100, updated: 0 });
    expect(f.cursors).toEqual(["099", "100"]);
    expect(await cleanupSubmissionMetadata(f.db, { apply: true, project: projectId, selection: review(inquiryPaths(...ids)) }))
      .toMatchObject({ scanned: 101, candidates: 100, updated: 100 });
    expect(f.getAll.mock.calls.map((args) => args.length)).toEqual([101, 2]);
    expect(f.commit).toHaveBeenCalledTimes(1);
  });

  it.each([
    { apply: false, returned: ["a", "a"] },
    { apply: false, returned: ["a", "extra"] },
    { apply: true, returned: ["a", "a"] },
    { apply: true, returned: ["a", "extra"] },
  ])("rejects mismatched paths even at the expected count (apply=$apply, returned=$returned)", async ({ apply, returned }) => {
    const f = fixture([]);
    f.getAll.mockResolvedValueOnce(returned.map(id => f.snapshot(
      record(id, "done", { contact: "private" }), `site_inquiries/${id}`, ["status", "contact"],
    )));
    const paths = inquiryPaths("a", "b");
    await expect(cleanupSubmissionMetadata(f.db, {
      apply, review: !apply, project: projectId, selection: apply ? review(paths) : paths,
    })).rejects.toThrow("paths");
    expect(f.batch).not.toHaveBeenCalled();
  });

  it.each(["deleted", "closed again"])("rejects a submission %s after review before writing its page", async (change) => {
    const records = [record("a", "done", { contact: "first" }), record("b", "done", { contact: "old" })];
    const f = fixture(records);
    const { reviewedSelection } = await cleanupSubmissionMetadata(f.db, {
      project: projectId, selection: inquiryPaths("a", "b"), review: true,
    });
    if (change === "deleted") records.pop();
    else records[1] = { ...record("b", "done", { contact: "new" }), version: 2 };
    await expect(cleanupSubmissionMetadata(f.db, { apply: true, project: projectId, selection: reviewedSelection }))
      .rejects.toThrow("changed");
    expect(f.batch).not.toHaveBeenCalled();
  });

  it("commits only the first page if the 101st submission changes after review", async () => {
    const records = Array.from({ length: 102 }, (_, index) => record(String(index), "done", { contact: "private" }));
    const f = fixture(records);
    const paths = inquiryPaths(...records.map(({ id }) => id));
    const { reviewedSelection } = await cleanupSubmissionMetadata(f.db, { project: projectId, selection: paths, review: true });
    records[100].version = 2;
    await expect(cleanupSubmissionMetadata(f.db, { apply: true, project: projectId, selection: reviewedSelection }))
      .rejects.toThrow("changed");
    expect(f.update.mock.calls.map(([ref]) => ref.path)).toEqual(paths.slice(0, 100));
    expect(f.batch).toHaveBeenCalledTimes(1);
    expect(f.commit).toHaveBeenCalledTimes(1);
  });

  it("stops on a concurrent update conflict instead of retrying against a changed submission", async () => {
    const f = fixture([record("a", "done", { contact: "private" })]);
    f.commit.mockRejectedValueOnce(new Error("precondition failed"));
    await expect(cleanupSubmissionMetadata(f.db, { apply: true, project: projectId, selection: review(inquiryPaths("a")) }))
      .rejects.toThrow("precondition failed");
    expect(f.commit).toHaveBeenCalledTimes(1);
  });

  it("refuses to write a selected document without a version", async () => {
    const f = fixture([{ ...record("a", "done", { contact: "private" }), noVersion: true }]);
    await expect(cleanupSubmissionMetadata(f.db, { apply: true, project: projectId, selection: review(inquiryPaths("a")) }))
      .rejects.toThrow("changed");
    expect(f.update).not.toHaveBeenCalled();
    expect(f.commit).not.toHaveBeenCalled();
  });

  it("rejects the page before creating a batch when a reviewed version differs by one nanosecond", async () => {
    const f = fixture([record("a", "done", { contact: "private" }), record("b", "rejected", { user_agent: "private" })]);
    const selection = review(inquiryPaths("a"));
    selection.submissions.push(...review(inquiryPaths("b"), { seconds: 0, nanoseconds: 1_000_001 }).submissions);
    await expect(cleanupSubmissionMetadata(f.db, { apply: true, project: projectId, selection })).rejects.toThrow("changed");
    expect(f.batch).not.toHaveBeenCalled();
  });

  it.each([
    { selection: undefined }, { selection: inquiryPaths("a") },
    { selection: review([]) }, { selection: review(["private_collection/id"]) },
    { selection: review(["site_inquiries/id/private/subdocument"]) },
    { selection: review(inquiryPaths(" ")) }, { selection: review(inquiryPaths("id\nvalue")) },
    { selection: review(inquiryPaths("id\u0000value")) }, { selection: review(inquiryPaths("id ")) },
    { selection: review(inquiryPaths("id"), { seconds: 1.5, nanoseconds: 0 }) },
    { selection: review(inquiryPaths("id"), { seconds: 1, nanoseconds: 1_000_000_000 }) },
    { selection: review(inquiryPaths("id", "id")) }, { selection: { project: projectId, submissions: [null] } },
    { selection: { ...review(inquiryPaths("id")), project: "demo-other" } },
  ])("rejects missing, duplicate or malformed selection before reading query documents: $selection", async ({ selection }) => {
    const f = fixture([]);
    await expect(cleanupSubmissionMetadata(f.db, { apply: true, project: projectId, selection })).rejects.toThrow();
    expect(f.getAll).not.toHaveBeenCalled();
    expect(f.filters).toEqual([]);
    expect(f.commit).not.toHaveBeenCalled();
  });

  const selection = path.join(tmpdir(), "approved.json");
  const scope = ["--project", projectId, "--selection", selection];

  it("defaults to dry-run and scopes the selected dry-run and apply options identically", () => {
    expect(readCleanupOptions([]).apply).toBe(false);
    expect(readCleanupOptions(["--dry-run"]).apply).toBe(false);
    for (const mode of ["--dry-run", "--apply"]) {
      expect(readCleanupOptions([mode, ...scope])).toEqual({
        apply: mode === "--apply", project: projectId, selection, reviewOutput: undefined,
      });
    }
  });

  it("allows a private review path outside the repository and rejects paths inside it", () => {
    const reviewOutput = path.join(tmpdir(), "review-output.json");
    expect(readCleanupOptions(["--dry-run", ...scope, "--review-output", reviewOutput]))
      .toMatchObject({ apply: false, reviewOutput });
    for (const file of ["review.json", path.resolve("public/review.json")]) {
      expect(() => readCleanupOptions(["--dry-run", ...scope, "--review-output", file])).toThrow();
    }
  });

  it("prints only totals, keeps versions private and refuses to overwrite the review file", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "syu-cleanup-"));
    const input = path.join(directory, "selection.json");
    const output = path.join(directory, "review.json");
    const f = fixture([record("private-id", "done", {
      contact: "private@example.test", user_agent: "private-browser", message: "private body",
    })]);
    const connect = vi.fn().mockResolvedValue(f.db);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      const paths = inquiryPaths("private-id");
      await writeFile(input, JSON.stringify(paths));
      const args = ["--dry-run", "--project", projectId, "--selection", input, "--review-output", output];
      await runCleanup(args, connect);
      expect(connect).toHaveBeenCalledExactlyOnceWith(projectId);
      const saved = await readFile(output, "utf8");
      expect(JSON.parse(saved)).toEqual(review(paths));
      await expect(runCleanup(args, connect)).rejects.toThrow();
      expect(await readFile(output, "utf8")).toBe(saved);
      expect(f.batch).not.toHaveBeenCalled();
      await runCleanup(["--apply", "--project", projectId, "--selection", output], connect);
      expect(f.commit).toHaveBeenCalledTimes(1);
      expect(log.mock.calls).toEqual(["dry-run", "apply"].map(mode => [JSON.stringify({
        mode, scanned: 1, candidates: 1, contactFields: 1, nonemptyContacts: 1,
        userAgentFields: 1, updated: mode === "apply" ? 1 : 0,
      })]));
    } finally {
      expect(path.dirname(directory)).toBe(path.resolve(tmpdir()));
      expect(path.basename(directory)).toMatch(/^syu-cleanup-/);
      await rm(directory, { recursive: true, force: true });
    }
  });

  it.each([
    { args: ["--unknown"] }, { args: ["--apply"] }, { args: ["--apply", "--project", "demo-fixture"] },
    { args: ["--apply", "--selection", "approved.json"] },
    { args: ["--dry-run", "--apply", ...scope] },
    { args: ["--apply", ...scope, "--project", "other-project"] },
    { args: ["--apply", ...scope, "--review-output", "review-output.json"] },
    { args: ["--dry-run", "--review-output", "review-output.json"] },
  ])("rejects ambiguous and incomplete CLI flags: $args", ({ args }) => {
    expect(() => readCleanupOptions(args)).toThrow();
  });
});
