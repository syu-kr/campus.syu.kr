import type { Dictionary, Locale } from "@/lib/i18n";

type MapDictionary = Dictionary["pages"]["map"];

// Keep these proper names consistent with the 3D entrance labels.
const englishBuildingNames = new Map([
  ["paul", "Paul Hall"],
  ["science-1", "Science Hall 1"],
  ["science-2", "Science Hall 2"],
  ["science-3", "Science Hall 3"],
]);

export function getEnglishBuildingName(id: string, locale: Locale) {
  return locale === "en" ? englishBuildingNames.get(id) : undefined;
}

export function formatMapFloor(
  floorNumber: number,
  locale: Locale,
  text: MapDictionary,
) {
  if (locale === "ko") {
    if (floorNumber < 0) {
      return `${text.basementFloor}${Math.abs(floorNumber)}${text.floorSuffix}`;
    }

    return `${floorNumber}${text.floorSuffix}`;
  }

  if (floorNumber < 0) {
    return `${text.basementFloor}${Math.abs(floorNumber)}`;
  }

  return `${floorNumber}${text.floorSuffix}`;
}

export function formatMapCountSummary(
  floors: number,
  facilities: number,
  locale: Locale,
  text: MapDictionary,
) {
  if (locale === "ko") {
    return `${text.totalPrefix} ${floors}${text.floorsUnit} · ${facilities}${text.facilitiesUnit}`;
  }

  return `${text.totalPrefix} ${floors} ${text.floorsUnit} · ${facilities} ${text.facilitiesUnit}`;
}

export function getFacilityCategoryLabel(
  category: string | undefined,
  text: MapDictionary,
) {
  const labels: Record<string, string> = {
    식당: text.categories.restaurant,
    카페: text.categories.cafe,
    의료: text.categories.medical,
    도서관: text.categories.library,
    체육: text.categories.sports,
    편의: text.categories.convenience,
    사무: text.categories.office,
    학습: text.categories.study,
    연구: text.categories.research,
  };

  return category ? labels[category] ?? category : "";
}
