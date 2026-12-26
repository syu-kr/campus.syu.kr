import type { Dictionary } from "@/lib/i18n";

type GraduationMetadata = {
  sourceTitle: string;
  lastVerifiedAt: string;
};

export function createGraduationAnswerSummary({
  metadata,
  text,
}: {
  metadata: GraduationMetadata;
  text: Dictionary["pages"]["graduation"]["answer"];
}) {
  return {
    question: text.question,
    answer: applyTemplate(text.body, {
      lastVerifiedAt: metadata.lastVerifiedAt,
      sourceTitle: metadata.sourceTitle,
    }),
  };
}

function applyTemplate(template: string, values: Record<string, string>) {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, value),
    template,
  );
}
