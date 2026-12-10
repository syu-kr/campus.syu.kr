// @vitest-environment node
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteExpiredDocuments } from "./cleanup_meet_rooms";
import { deleteOldTokens } from "./cleanup_old_tokens";

const now = Timestamp.fromMillis(1_000);
const selectedVersion = Timestamp.fromMillis(100);
const renewedVersion = Timestamp.fromMillis(200);

function database({ renewal, code }: { renewal?: "first" | "every"; code?: number } = {}) {
  const records = new Map([["renewed", selectedVersion], ["stale", selectedVersion]]);
  const get = vi.fn(async () => {
    const docs = [...records]
      .filter(([id, updateTime]) => !(renewal === "first" && id === "renewed" && updateTime !== selectedVersion))
      .map(([id, updateTime]) => ({ ref: { id }, id, updateTime }));
    return { empty: docs.length === 0, docs, size: docs.length };
  });
  const where = vi.fn(() => ({ limit: () => ({ get }) }));
  let batchNumber = 0;
  const batch = vi.fn(() => {
    batchNumber++;
    if (renewal === "every" || (renewal === "first" && batchNumber === 1)) {
      records.set("renewed", Timestamp.fromMillis(100 + batchNumber * 100));
    }
    const deletes: { ref: { id: string }; condition?: { lastUpdateTime: Timestamp } }[] = [];
    return {
      delete: (ref: { id: string }, condition?: { lastUpdateTime: Timestamp }) => {
        deletes.push({ ref, condition });
      },
      commit: async () => {
        // Model Firestore's atomic precondition check before applying any deletes.
        if (deletes.some(({ ref, condition }) =>
          condition && !records.get(ref.id)?.isEqual(condition.lastUpdateTime))) {
          throw Object.assign(new Error("fixture commit rejected"), { code });
        }
        for (const { ref } of deletes) records.delete(ref.id);
      },
    };
  });
  const db = { collection: () => ({ where }), batch } as unknown as Firestore;
  return { db, records, get, where };
}

beforeEach(() => vi.spyOn(console, "log").mockImplementation(() => undefined));

describe.each([
  { name: "token subscription", field: "last_updated", cleanup: (db: Firestore) => deleteOldTokens(db, now) },
  { name: "rate-limit reset", field: "expires_at", cleanup: (db: Firestore) => deleteExpiredDocuments(db, "api_rate_limits", now) },
])("stale document cleanup: $name", ({ field, cleanup }) => {
  it("deletes unchanged query snapshots and reports the committed count", async () => {
    const fixture = database();
    expect(await cleanup(fixture.db)).toBe(2);
    expect(fixture.records.size).toBe(0);
    expect(fixture.where).toHaveBeenCalledWith(field, "<=", now);
    expect(fixture.get).toHaveBeenCalledTimes(2);
  });

  it("preserves the batch and fails immediately for an unavailable provider", async () => {
    const fixture = database({ renewal: "first", code: 14 });
    await expect(cleanup(fixture.db)).rejects.toMatchObject({ code: 14 });
    expect(fixture.records.get("renewed")).toEqual(renewedVersion);
    expect(fixture.records.get("stale")).toEqual(selectedVersion);
    expect(fixture.get).toHaveBeenCalledTimes(1);
  });
});

it("re-reads an expired batch after a write precondition conflict", async () => {
  const fixture = database({ renewal: "first", code: 9 });
  await expect(deleteExpiredDocuments(fixture.db, "api_rate_limits", now)).resolves.toBe(1);
  expect(fixture.records.get("renewed")).toEqual(renewedVersion);
  expect(fixture.records.has("stale")).toBe(false);
  expect(fixture.where).toHaveBeenNthCalledWith(2, "expires_at", "<=", now);
  expect(fixture.get).toHaveBeenCalledTimes(3);
});

it("fails visibly after a bounded number of repeated write precondition conflicts", async () => {
  const fixture = database({ renewal: "every", code: 9 });
  await expect(deleteExpiredDocuments(fixture.db, "api_rate_limits", now)).rejects.toMatchObject({ code: 9 });
  expect(fixture.records.has("stale")).toBe(true);
  expect(fixture.get).toHaveBeenCalledTimes(3);
});

it("keeps the token cleanup's existing abort after a write precondition conflict", async () => {
  const fixture = database({ renewal: "first", code: 9 });
  await expect(deleteOldTokens(fixture.db, now)).rejects.toMatchObject({ code: 9 });
  expect(fixture.records.has("stale")).toBe(true);
  expect(fixture.get).toHaveBeenCalledTimes(1);
});
