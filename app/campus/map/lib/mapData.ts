import buildingData from "../data/buildings.json";
import type { Destination } from "../walk/stops";

export interface Facility {
  id: string;
  name: string;
  nameEn?: string;
  aliases?: string[];
  walkStart?: Destination;
  category:
    | "식당"
    | "카페"
    | "의료"
    | "도서관"
    | "체육"
    | "편의"
    | "사무"
    | "학습"
    | "연구";
  description?: string;
}

export interface Floor {
  // Some university notices only identify the basement or the building.
  floor: number | "basement" | "unassigned";
  description?: string;
  facilities: Facility[];
}

export interface FacilityLocation {
  floorIndex: number;
  facilityIndex: number;
}

export interface FacilitySearchSelection {
  buildingId: string;
  facility?: FacilityLocation;
}

export interface Building {
  id: string;
  name: string;
  nameEn?: string;
  aliases?: string[];
  guide?: "facultyHousing" | "childcare";
  lat: string | number;
  lng: string | number;
  category: string;
  floors: Floor[];
  image?: string;
}

export const categoryColors: Record<string, string> = {
  식당: "#FF6B6B",
  카페: "#FFA07A",
  의료: "#4ECDC4",
  도서관: "#FFD93D",
  체육: "#6BCB77",
  편의: "#4D96FF",
  사무: "#9B59B6",
  학습: "#3498DB",
};

// JSON 파일에서 건물 데이터 로드
export const buildings: Building[] = buildingData.buildings as Building[];

// The public disclosure reports area in m² for the entire childcare center.
export const childcareAreas = [
  ["classrooms", 267],
  ["health", 30],
  ["meals", 18],
  ["teachers", 11],
  ["other", 20],
] as const;

// ID로 건물 조회
export function getBuildingById(id: string): Building | undefined {
  return buildings.find((b) => b.id === id);
}

interface SearchResult {
  building: Building;
  floor?: Floor;
  facility?: Facility;
}

function normalizeMapQuery(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

const eastGateNames = ["동문", "후문", "후문(동문)", "East Gate", "Back Gate", "East Gate (Back Gate)"]
  .map(normalizeMapQuery);

export function matchesEastGate(query: string) {
  return eastGateNames.includes(normalizeMapQuery(query));
}

// Search the static directory by reference so duplicate names retain their floor and panel focus.
const directory: SearchResult[] = [
  ...buildings.map(building => ({ building })),
  ...buildings.flatMap(building => building.floors.flatMap(floor =>
    floor.facilities.map(facility => ({ building, floor, facility })))),
];
const searchIndex = directory.map(result => {
  const item = result.facility ?? result.building;
  const names = [item.name, item.nameEn ?? "", ...(item.aliases ?? [])];
  const description = result.facility?.description ?? "";
  return {
    result,
    names: names.map(normalizeMapQuery),
    description: normalizeMapQuery(description),
    codes: [...names, description].join(" ").toLowerCase().match(/\b[a-z]{2}\b/g),
  };
});

export function searchFacilities(query: string): SearchResult[] {
  const key = normalizeMapQuery(query);
  if (!key) return [];
  const shortCode = key.length === 2 && searchIndex.some(entry => entry.codes?.includes(key));
  const exact: SearchResult[] = [];
  const prefix: SearchResult[] = [];
  const partial: SearchResult[] = [];
  for (const { result, names, description, codes } of searchIndex) {
    if (names.includes(key)) exact.push(result);
    // Short codes like CU must not match the middle of Faculty.
    else if (shortCode && !codes?.includes(key)) continue;
    else if (names.some(name => name.startsWith(key))) prefix.push(result);
    else if (names.some(name => name.includes(key)) || description.includes(key)) partial.push(result);
  }
  return [...exact, ...prefix, ...partial];
}
