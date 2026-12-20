import type { Dictionary, Locale } from "@/lib/i18n";
import { getBuildingById, type Building, type Floor } from "./mapData";

type MapDictionary = Dictionary["pages"]["map"];

export function getEnglishBuildingName(id: string, locale: Locale) {
  return locale === "en" ? getBuildingById(id)?.nameEn : undefined;
}

export function formatMapFloor(
  floorNumber: Floor["floor"],
  locale: Locale,
  text: MapDictionary,
) {
  if (floorNumber === "basement") return text.basementArea;
  if (floorNumber === "unassigned") return text.unconfirmedFloor;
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

export function formatMapBuildingSummary(
  building: Building,
  locale: Locale,
  text: MapDictionary,
) {
  const groups = building.floors;
  if (!groups.length) {
    return building.guide ? text.buildingGuides[building.guide] : text.noFacilityInfo;
  }
  const floors = groups.filter(group => group.floor !== "unassigned").length;
  const facilities = groups.reduce((sum, group) => sum + group.facilities.length, 0);
  if (locale === "ko") {
    return `${text.totalPrefix} ${floors}${text.floorsUnit} · ${facilities}${text.facilitiesUnit}`;
  }

  const floorUnit = floors === 1 ? text.floorUnit : text.floorsUnit;
  const facilityUnit = facilities === 1 ? text.facilityUnit : text.facilitiesUnit;
  return `${text.totalPrefix} ${floors} ${floorUnit} · ${facilities} ${facilityUnit}`;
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
