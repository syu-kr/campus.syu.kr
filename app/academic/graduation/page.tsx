import GraduationPageClient from "@/app/features/academic/GraduationPageClient";
import { createGraduationClientReference, readGraduationReference } from "@/lib/server/graduation-data";

export default async function GraduationPage() {
  const snapshot = await readGraduationReference();

  return <GraduationPageClient snapshot={createGraduationClientReference(snapshot)} />;
}
