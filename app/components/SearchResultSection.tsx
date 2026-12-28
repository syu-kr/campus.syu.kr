"use client";

import Link from "next/link";

import type { CategorizedSearchResults } from "@/lib/home";
import { trackCampusAnalytics } from "@/lib/campus-analytics";
import { useDictionary, useLocale } from "@/app/components/LocaleProvider";
import { buttonStyles } from "./Button";
import { SearchResultCard } from "./SearchResultCard";

interface SearchResultSectionProps {
  categorizedResults: CategorizedSearchResults;
  searchQuery: string;
}

export function SearchResultSection({
  categorizedResults,
  searchQuery,
}: SearchResultSectionProps) {
  const dictionary = useDictionary();
  const locale = useLocale();

  return (
    <div className="space-y-6">
      {Object.entries(categorizedResults)
        .filter(([, category]) => category.items.length > 0)
        .map(([key, category]) => {
          const preview = category.items.slice(0, 3);
          return (
            <div key={key} className="pb-4 border-b border-neutral-200">
              <div className="mb-3 flex items-center justify-between gap-x-2">
                <h2 className="min-w-0 text-lg font-semibold text-neutral-900">
                  {category.label}{" "}
                  <span className="inline-block whitespace-nowrap text-sm font-medium text-neutral-500">
                    {preview.length}{locale === "en" && " "}{dictionary.search.previewLabel}
                  </span>
                </h2>
                <Link
                  data-search-result-id={`category:${key}`}
                  onClick={() => trackCampusAnalytics("site_search_result_click", "category")}
                  href={{
                    pathname: category.linkPath,
                    query: { search: searchQuery },
                  }}
                  className={buttonStyles("ghost", "-mr-2 shrink-0 px-2")}
                >
                  {dictionary.search.viewAll} →
                </Link>
              </div>

              <div className={key === "phoneNumbers" || key === "academicSchedule"
                ? "rounded-card border border-[var(--sys-outline-variant)] bg-white divide-y divide-[var(--sys-outline-variant)]"
                : "notice-workspace-list divide-y divide-[var(--sys-outline-variant)]"}
              >
                {preview.map((item) => (
                  <SearchResultCard
                    key={getSearchResultKey(item)}
                    item={item}
                    query={searchQuery}
                  />
                ))}
              </div>
            </div>
          );
        })}
      {Object.entries(categorizedResults).some(([, category]) => category.items.length === 0) && (
        <nav aria-label={dictionary.search.otherCategories} className="flex flex-wrap gap-2">
          {Object.entries(categorizedResults)
            .filter(([, category]) => category.items.length === 0)
            .map(([key, category]) => (
              <Link
                key={key}
                data-search-result-id={`category:${key}`}
                onClick={() => trackCampusAnalytics("site_search_result_click", "category")}
                href={{ pathname: category.linkPath, query: { search: searchQuery } }}
                className={buttonStyles("ghost", "max-w-full px-2 text-center")}
              >
                {category.label} {dictionary.search.viewAll} →
              </Link>
            ))}
        </nav>
      )}
    </div>
  );
}

function getSearchResultKey(
  item: CategorizedSearchResults[string]["items"][number],
): string {
  if ("phone" in item) {
    return `${item.department}-${item.phone}`;
  }

  return item.id;
}
