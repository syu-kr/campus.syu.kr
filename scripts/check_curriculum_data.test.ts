// @vitest-environment node
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";

const script = path.resolve("scripts/check_curriculum_data.mjs");
const strict = "--require-sources";
const files = ["발췌.pdf", "전체.pdf", "교육과정.pdf"];
const [excerpt, full, curriculum] = files;
const hash = (text: string) => createHash("sha256").update(text).digest("hex").toUpperCase();
let root: string;
let cwd: string;
let config: string;
const external = (name: string) => path.join(root, "개인 원본", name);

beforeAll(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "syu-curriculum-"));
  cwd = path.join(root, "project");
  config = path.join(cwd, ".curriculum-sources.local.json");
  mkdirSync(external(""));
  for (const name of files) writeFileSync(external(name), name);
  for (const file of [
    "data-source/curriculum/curriculum-courses-2025-ocr.json",
    "data-source/curriculum/curriculum-courses-2025-audit.json",
    "data-source/curriculum/curriculum-course-verifications.json",
    "public/data/curriculum-courses-2025-verified.json",
    "public/data/curriculum-course-selection-rules.json",
    "public/data/curriculum-courses-2026-verified.json",
    "public/data/curriculum-course-selection-rules-2026.json",
    "public/data/graduation-requirements-2026.json",
  ]) {
    const target = path.join(cwd, file);
    mkdirSync(path.dirname(target), { recursive: true });
    if (file.endsWith("course-verifications.json") || /(?:courses-2026-verified|requirements-2026)\.json$/.test(file)) {
      const data = JSON.parse(readFileSync(file, "utf8"));
      Object.assign(data.metadata, file.endsWith("course-verifications.json")
        ? { sourceFile: excerpt, sourceSha256: hash(excerpt), fullSourceFile: full, fullSourceSha256: hash(full) }
        : { sourceFile: curriculum, sourceSha256: hash(curriculum) });
      writeFileSync(target, JSON.stringify(data));
    } else {
      copyFileSync(file, target);
    }
  }
});

beforeEach(() => {
  rmSync(config, { force: true });
  for (const name of files) copyFileSync(external(name), path.join(cwd, name));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

function check(status: 0 | 1, ...args: string[]) {
  const result = spawnSync(process.execPath, [script, ...args], { cwd, encoding: "utf8" });
  const output = result.stdout + result.stderr;
  expect(output).not.toContain("개인 원본");
  expect(result.status, result.stderr).toBe(status);
  if (status === 1) expect(output).not.toContain("확인 완료");
  return output;
}

it("ignores local configuration during ordinary checks and warns for each absent default", () => {
  writeFileSync(config, "{");
  for (const name of files) rmSync(path.join(cwd, name));
  expect(check(0).match(/건너뜁니다/g)).toHaveLength(3);
});

it("requires every default in strict mode", () => {
  expect(check(0, strict)).toContain("원본 PDF 3개 SHA-256 확인 완료");
  rmSync(path.join(cwd, full));
  check(1, strict);
});

it("rejects an altered default file during ordinary checks", () => {
  writeFileSync(path.join(cwd, full), "changed");
  expect(check(1)).toContain("해시가 검증 당시와 다릅니다");
});

it("does not substitute a valid default for a missing configured original", () => {
  writeFileSync(config, JSON.stringify({ "source-2025": external("없음.pdf") }));
  expect(check(1, strict)).toContain("지정한 원본 파일이 없습니다");
});

it("prefers CLI paths to local settings and falls back to metadata for omitted keys", () => {
  rmSync(path.join(cwd, excerpt));
  rmSync(path.join(cwd, full));
  writeFileSync(config, JSON.stringify({
    "source-2025": external(full),
    "full-source-2025": path.relative(cwd, external(full)),
  }));
  expect(check(0, strict, "--source-2025", external(excerpt))).toContain("원본 PDF 3개 SHA-256 확인 완료");
});

it("accepts all three CLI overrides without default files", () => {
  for (const name of files) rmSync(path.join(cwd, name));
  check(0, strict, "--source-2025", external(excerpt), "--full-source-2025", external(full),
    "--source-2026", path.relative(cwd, external(curriculum)));
});

it.each(["--source-2025", "--full-source-2025", "--source-2026"])("rejects missing explicit files for %s", (flag) => {
  check(1, flag, external("없음.pdf"));
});

it("rejects swapped originals even in ordinary checks", () => {
  expect(check(1, "--source-2025", external(full))).toContain("해시가 검증 당시와 다릅니다");
});

it("fails strict verification when the configured 2026 file has a different hash", () => {
  writeFileSync(config, JSON.stringify({ "source-2026": external(excerpt) }));
  check(1, strict);
});

it.each([
  ["--source-2026"],
  ["--source-2027", curriculum],
  ["--source-2025", " "],
  ["--source-2025", excerpt, "--source-2025", excerpt],
  ["--full-source-2025", "."],
])("rejects invalid arguments for %s", (...args) => {
  check(1, ...args);
});

it.each(["{", '{"source-2025":42}', '{"source-2027":"unknown.pdf"}'])("rejects invalid strict settings: %s", (text) => {
  writeFileSync(config, text);
  check(1, strict);
});
