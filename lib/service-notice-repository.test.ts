import { createHash } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const files = vi.hoisted(() => ({ readdir: vi.fn(), readFile: vi.fn() }));
vi.mock("node:fs/promises", () => ({ ...files, default: files }));

const original = "---\ntitle: 공지\ndate: 2026-12-15\n---\n본문";
const hash = createHash("sha256").update(original).digest("hex");
const english = `---\ntitle: Notice\nlang: en\nsourceSha256: ${hash}\n---\nText`;

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("VERCEL", "1");
  files.readdir.mockReset().mockResolvedValue(["001-test.md"]);
  files.readFile.mockReset().mockResolvedValue(original);
});
afterEach(() => { vi.unstubAllEnvs(); });

it("shares only immutable repository reads per locale and gives each caller its own records", async () => {
  const { getRepositoryServiceNotices: list, readRepositoryManagedContent } = await import("./service-notice-repository");
  const [a, b] = await Promise.all([list(), list("ko")]);
  a[0].title = "modified locally";
  expect(b[0].title).toBe("공지");
  expect((await list())[0].title).toBe("공지");
  expect(files.readFile).toHaveBeenCalledOnce();
  files.readFile.mockResolvedValueOnce(original).mockResolvedValueOnce(english);
  expect((await list("en"))[0].title).toBe("Notice");
  expect((await list("en"))[0].title).toBe("Notice");
  expect(files.readFile).toHaveBeenCalledTimes(3);
  files.readdir.mockRejectedValueOnce(new Error("read failed"));
  await expect(readRepositoryManagedContent(true)).rejects.toThrow("read failed");
});

it("retries missing sources, read errors, date fallback and invalid translations", async () => {
  const { getRepositoryServiceNotices: list } = await import("./service-notice-repository");
  files.readdir.mockRejectedValueOnce({ code: "ENOENT" }).mockResolvedValueOnce([]);
  expect(await list()).toEqual([]);
  expect(await list()).toEqual([]);
  files.readFile.mockRejectedValueOnce(new Error("read failed")).mockResolvedValueOnce("undated");
  await expect(list()).rejects.toThrow("read failed");
  expect((await list())[0].title).toBe("무제");
  expect((await list())[0].title).toBe("공지");
  files.readFile.mockResolvedValueOnce(original).mockRejectedValueOnce({ code: "ENOENT" });
  expect((await list("en"))[0].lang).toBe("ko");
  files.readFile.mockResolvedValueOnce(original).mockResolvedValueOnce(english.replace(hash, "stale"));
  expect((await list("en"))[0].lang).toBe("ko");
  files.readFile.mockResolvedValueOnce(original).mockResolvedValueOnce(english);
  expect((await list("en"))[0].lang).toBe("en");
});
