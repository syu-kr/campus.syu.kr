import buildingData from "../data/buildings.json";
import { getDictionary } from "@/lib/i18n";
import type { Destination } from "../walk/stops";

interface Facility {
  id: string;
  name: string;
  nameEn?: string;
  aliases?: string[];
  walkStart?: Destination;
  locationNote?: "postOffice" | "salemGuests";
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

// Use the same labels as the walk. The main gate is the default camera, not a destination.
const outdoorAliases = {
  gate: ["정문", "소나무길", "Main Gate", "Pine Walk"],
  eastGate: ["동문", "후문", "East Gate", "Back Gate"],
  solomon: ["솔로몬 광장", "Solomon Square"],
  shuttle: ["셔틀", "셔틀버스", "셔틀 정류장", "셔틀버스 승차장", "통학버스", "Shuttle Stop", "Shuttle Bus Stop"],
  fountain: ["분수", "분수대", "대강당 분수"],
  lake: ["제명호", "제명호 산책로", "호수", "James Lake", "Lake Trail"],
  facultyTennisEdge: ["교직원 테니스장", "Faculty Tennis Courts"],
  basketball: ["농구장", "Basketball Court"],
  futsal: ["풋살장", "운동장", "대운동장", "Futsal Court", "Athletic Field", "Sports Field"],
  courtyard: ["어린이집 앞길", "상담센터 앞길"],
  scienceOneCourtyard: ["제1과학관 안뜰", "Science Hall 1 Courtyard"],
  complexSunken: ["선큰", "선큰광장", "Sunken Plaza"],
  danielParking: ["다니엘관 주차장", "다니엘관 지하주차장", "Daniel Hall Parking"],
  studentTennisEdge: ["학생 테니스장", "Student Tennis Courts"],
  lakePavilion: ["제명호 정자", "Lake Pavilion", "제명호 서쪽 산책로"],
  libraryParking: ["도서관 주차장", "중앙도서관 주차장", "Library Parking"],
  musicParking: ["음악관 주차장", "Music Hall Parking"],
  sportsParking: ["체육관 주차장", "Sports Center Parking"],
  scienceThreeParking: ["제3과학관 주차장", "Science Hall 3 Parking"],
  samuelGrove: ["사무엘관 산책로", "Samuel Hall Trail"],
  samuelSayPath: ["사무엘관 지름길", "SAY 지름길", "SAY Shortcut"],
  libraryDiagonal: ["도서관 지름길", "로터리", "Library Shortcut", "Roundabout"],
  designPath: ["디자인관 지름길", "Design Hall Shortcut"],
  labPath: ["실험동물실 지름길", "Animal Lab Shortcut"],
  danielPlaza: ["다니엘관 광장", "요한관 광장", "Daniel Hall Plaza", "John Hall Plaza"],
} satisfies Partial<Record<Destination | "gate", string[]>>;
type OutdoorPlace = keyof typeof outdoorAliases;
const outdoorIndex = (Object.keys(outdoorAliases) as OutdoorPlace[]).map(place => ({
  place,
  names: [getDictionary("ko").pages.map.walk[place], getDictionary("en").pages.map.walk[place],
    ...outdoorAliases[place]].map(normalizeMapQuery),
}));

export function searchOutdoorPlaces(query: string) {
  const key = normalizeMapQuery(query);
  const exact: OutdoorPlace[] = [];
  const partial: OutdoorPlace[] = [];
  if (key.length < 2 || /^[a-z]{2}$/.test(key)) return { exact, partial };
  for (const { place, names } of outdoorIndex) {
    if (names.includes(key)) exact.push(place);
    else if (names.some(name => name.includes(key))) partial.push(place);
  }
  return { exact, partial };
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
