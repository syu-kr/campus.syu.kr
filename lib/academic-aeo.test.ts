import { expect, it } from "vitest";
import { createGraduationAnswerSummary } from "./academic-aeo";
import { getDictionary } from "./i18n";

it.each(["ko", "en"] as const)("keeps verified graduation facts separate from request time in %s", locale => {
  const summary = createGraduationAnswerSummary({ text: getDictionary(locale).pages.graduation.answer, metadata: { sourceTitle: "2026학년도 요람", lastVerifiedAt: "2026-09-14" } });
  expect(summary.answer).toContain("2026학년도 요람");
  expect(summary.answer).toContain("2026-09-14");
  expect(summary.answer).toContain("SU-WINGs");
  expect(summary).not.toHaveProperty("updatedAt");
});
