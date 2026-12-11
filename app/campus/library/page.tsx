import { getKoreaNow } from "@/lib/home";
import LibraryPageClient from "./LibraryPageClient";

export default function LibraryPage() {
  return <LibraryPageClient initialNowIso={getKoreaNow().toISOString()} />;
}
