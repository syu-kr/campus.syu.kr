// @vitest-environment node

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/postcss";
import postcss from "postcss";
import { expect, it } from "vitest";

it("compiles app and shared UI utilities without watching the repository or audit files", async () => {
  const from = resolve("app/globals.css");
  const source = await readFile(from, "utf8");
  // Fail before invoking the expensive repository-wide scanner if this is removed.
  expect(source).toMatch(/@import\s+["']tailwindcss["']\s+source\(none\)/);

  const result = await postcss([tailwindcss()]).process(source, { from });
  const files = result.messages.filter(m => m.type === "dependency").map(m => resolve(m.file));
  const dirs = result.messages.filter(m => m.type === "dir-dependency").map(m => resolve(m.dir));
  expect(files).toContain(resolve("app/campus/map/walk/WalkExperience.tsx"));
  expect(files).toContain(resolve("lib/search.tsx"));
  expect(result.css).toContain(".bg-yellow-100");
  expect(dirs).toContain(resolve("app"));
  expect(dirs).toContain(resolve("lib"));
  for (const dir of dirs) {
    expect([resolve("app"), resolve("components"), resolve("lib")]).toContain(dir);
  }
}, 30_000);
