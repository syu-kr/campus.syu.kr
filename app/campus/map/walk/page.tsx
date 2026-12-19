import type { Metadata } from "next";
import { headers } from "next/headers";
import { getDictionary } from "@/lib/i18n";
import { LOCALE_HEADER_NAME, normalizeLocale } from "@/lib/i18n/routing";
import { createPageMetadata } from "@/lib/page-metadata";
import WalkExperience from "./WalkExperience";
import { destinations } from "./stops";

export async function generateMetadata(): Promise<Metadata> {
  const locale = normalizeLocale((await headers()).get(LOCALE_HEADER_NAME));
  const walk = getDictionary(locale).pages.map.walk;
  return createPageMetadata({
    title: `${walk.title} | SYU CAMPUS`,
    description: `${walk.route} ${walk.disclaimer}`,
    pathname: "/campus/map/walk",
    locale,
  });
}

export default async function CampusWalkPage({ searchParams }: {
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { from } = await searchParams;
  const start = destinations.find(id => id === from);
  return <WalkExperience key={start ?? "gate"} from={start} />;
}
