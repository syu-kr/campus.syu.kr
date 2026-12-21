import buildingData from "../data/buildings.json";
import { getDictionary } from "@/lib/i18n";
import { destinations, directories, walkFromBuilding, type Destination } from "../walk/stops";

interface Facility {
  id: string;
  name: string;
  nameEn?: string;
  aliases?: string[];
  walkStart?: Destination;
  locationNote?: keyof ReturnType<typeof getDictionary>["pages"]["map"]["locationNotes"];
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
  directoryAsOf?: string;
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

export function walkFromSelection(buildingId?: string, selection?: FacilitySearchSelection) {
  const target = selection?.facility;
  if (buildingId && target && selection.buildingId === buildingId) {
    const floor = getBuildingById(buildingId)?.floors[target.floorIndex];
    const entrance = floor?.facilities[target.facilityIndex]?.walkStart;
    if (entrance) return entrance;
  }
  return walkFromBuilding(buildingId);
}

interface SearchResult {
  building: Building;
  floor?: Floor;
  facility?: Facility;
}

function normalizeMapQuery(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

function numberedTitleKeys(key: string) {
  return /^제\d/.test(key) ? [key, key.slice(1)] : [key];
}

// Use the same labels as the walk. The main gate is the default camera, not a destination.
type WalkPlace = Destination | "gate";
const outdoorAliases: Partial<Record<WalkPlace, string[]>> = {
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
};

// Keep former entrance labels searchable without replacing the corresponding building pin.
const entranceAliases: Partial<Record<WalkPlace, string[]>> = {
  foodLab: ["식영실습관 앞길", "식영관 앞길"],
  artDesign: ["아트앤디자인관 정문", "Art and Design Hall Main Entrance"],
  artDesignEast: ["아트앤디자인관 동쪽 출입구", "Art and Design Hall East Entrance"],
  artDesignWest: ["아트앤디자인관 남서쪽 출입구", "Art and Design Hall Southwest Entrance"],
  studentStore: ["Student Center CU Entrance"],
  studentLounge: ["Student Center SU Lounge Entrance"],
  danielMain: ["Daniel Hall West Entrance"],
};
const walkIndex = (["gate", ...destinations] as const).map(place => {
  const outdoor = outdoorAliases[place];
  const aliases = outdoor ?? entranceAliases[place] ?? [];
  const names = [getDictionary("ko").pages.map.walk[place], getDictionary("en").pages.map.walk[place], ...aliases];
  const buildingId = place === "gate" ? undefined : directories[place];
  const building = buildingId && walkFromBuilding(buildingId) === place ? getBuildingById(buildingId) : undefined;
  // Avoid duplicating the normal pin result for a building's own name.
  const titles = building ? [building.name, building.nameEn ?? ""].map(normalizeMapQuery) : [];
  const keys = names.map(normalizeMapQuery).filter(key => !titles.some(title => title.startsWith(key)))
    .flatMap(numberedTitleKeys);
  return { place, names: keys, outdoor: !!outdoor };
});

export function searchWalkPlaces(query: string) {
  const key = normalizeMapQuery(query);
  const exact: WalkPlace[] = [];
  const partial: WalkPlace[] = [];
  if (key.length < 2 || /^[a-z]{2}$/.test(key)) return { exact, partial };
  for (const { place, names, outdoor } of walkIndex) {
    if (names.includes(key)) exact.push(place);
    else if (outdoor && names.some(name => name.includes(key))) partial.push(place);
  }
  return { exact, partial };
}

// Only expand explicit ranges in the Korean directory. 5010·5014 is a list,
// while 101-1 is a single room. Floor numbers always come from the directory.
function listedRooms(name: string): string[] {
  const match = /([bB]?)(\d{3,4}(?:-\d+)?)(?:([~·])([bB]?\d{3,4}))?호/.exec(name);
  if (!match) return [];
  const [, prefix, number, separator, end] = match;
  const start = (prefix + number).toLowerCase();
  if (!separator) return [start];
  if (separator === "·") return [start, end.toLowerCase()];
  const last = Number(end.replace(/^b/i, ""));
  return Array.from({ length: last - Number(number) + 1 }, (_, i) => prefix.toLowerCase() + (Number(number) + i));
}

// Accept the short part of a shared title such as "제1실습관/창업보육센터".
// Match the longest name first so "Design Hall" cannot claim "Art & Design Hall".
const buildingsByTitle = new Map<string, Set<Building>>();
for (const building of buildings) {
  const titles = [building.name, building.nameEn ?? "", ...(building.aliases ?? [])];
  const keys = titles.flatMap(title => [title, ...title.split(/[()/]/)]).map(normalizeMapQuery)
    .flatMap(numberedTitleKeys);
  for (const key of keys) {
    if (key.length < 2) continue;
    const matches = buildingsByTitle.get(key) ?? new Set<Building>();
    matches.add(building);
    buildingsByTitle.set(key, matches);
  }
}
const buildingKeys = [...buildingsByTitle.keys()].sort((a, b) => b.length - a.length);

function facilityQuery(query: string) {
  // Parse before removing spaces: "401 4F" is not room 4014, and the B in IRB 402
  // belongs to the name. Keep the hyphen in 101-1 but not in a building alias.
  const text = query.normalize("NFKC").toLowerCase()
    .replace(/(?<=\d{3})\s*[\p{Pd}−]\s*(?=\d)/gu, "-")
    .replace(/-(?=\d\s*(?:층|f(?![a-z])))/g, " ") // Room 401 - 4F
    .replace(/(?<!\d)-|-(?!\d)|[^\p{L}\p{N}-]+/gu, " ")
    .replace(/(?<![a-z])(?:room|rm)(?:\s*no)?(?=b\s*\d{3})/g, "$& ")
    .replace(/(?<![a-z])b\s+(?=\d)/g, "b")
    // Consume "4th Floor" before "Floor 1" in "4th Floor 1실습관".
    .replace(/(?<![\d-])(\d)(?:st|nd|rd|th)\s+floor\b/g, "$1층")
    .replace(/(?<![a-z])floor\s*(b?\d)(?!\d)/g, "$1층");
  // A one-digit B level must consume the suffix too. B105 is a room.
  const level = /지하\s*\d\s*층|(?<![a-z])b\d(?!\d)(?:\s*(?:층|f(?![a-z])))?|(?<![\d-])\d\s*(?:층|f(?![a-z]))|지하\s*층?|basement/.exec(text);
  let floor: Floor["floor"] | undefined;
  if (level) {
    const number = level[0].match(/\d/);
    floor = number ? Number(number[0]) * (/^(지하|b)/.test(level[0]) ? -1 : 1) : "basement";
  }
  // Remove the matched occurrence, e.g. the trailing B1 in "B105 B1".
  const rest = level ? text.slice(0, level.index) + " " + text.slice(level.index + level[0].length) : text;
  const room = /(?<![\d-])(?:(?<![a-z])b)?\d{3,4}(?:-\d+)?(?![\d-])/.exec(rest);
  const label = normalizeMapQuery(rest);
  let term = label;
  if (room) {
    const before = rest.slice(0, room.index).replace(/(?:(?<![a-z])(?:room|rm)(?:\s*no)?|호실)\s*$/, "");
    const after = rest.slice(room.index + room[0].length).replace(/^\s*호(?:실|\s+실(?![가-힣]))?/, "");
    term = normalizeMapQuery(before + after);
  }

  // Both orders can contain two titles, e.g. "국제교육관 연결통로 백주년기념관 3층".
  // Try each distinct building against its own rows, preferring the longest title.
  const scopes = new Map<Building, string>();
  if (level || room || !buildingKeys.some(key => key.includes(label))) {
    for (const key of buildingKeys) {
      if (!term.includes(key)) continue;
      for (const building of buildingsByTitle.get(key)!) {
        if (!scopes.has(building)) scopes.set(building, key);
      }
    }
  }
  return { scopes, floor, label, room: room?.[0], term };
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
    rooms: result.facility ? listedRooms(result.facility.name) : [],
    description: normalizeMapQuery(description),
    codes: [...names, description].join(" ").toLowerCase().match(/\b[a-z]{2}\b/g),
  };
});

const shortCodes = new Set(searchIndex.flatMap(entry => entry.codes ?? []));

function withoutBuilding(text: string, scope?: string) {
  if (!scope) return text;
  // Preserve the name in "박물관 - 특별전시실 박물관 5층".
  return text.endsWith(scope) ? text.slice(0, -scope.length) : text.replace(scope, "");
}

export function searchFacilities(query: string): SearchResult[] {
  const key = normalizeMapQuery(query);
  if (!key) return [];
  const parsed = facilityQuery(query);
  const exact: SearchResult[] = [];
  const prefix: SearchResult[] = [];
  const partial: SearchResult[] = [];
  for (const { result, names, description, codes, rooms } of searchIndex) {
    if (names.includes(key)) {
      exact.push(result);
      continue;
    }
    const scope = parsed.scopes.get(result.building);
    if (parsed.scopes.size && (!scope || !result.facility)) continue;
    const floor = result.floor?.floor;
    if (parsed.floor === "basement") {
      if (floor !== "basement" && !(typeof floor === "number" && floor < 0)) continue;
    } else if (parsed.floor !== undefined && floor !== parsed.floor) continue;
    const label = withoutBuilding(parsed.label, scope);
    if (names.includes(label)) {
      exact.push(result);
      continue;
    }
    if (parsed.room && !rooms.includes(parsed.room)) continue;
    const term = withoutBuilding(parsed.term, scope);
    if (!term || names.includes(term)) exact.push(result);
    // Short codes like CU must not match the middle of Faculty.
    else if (shortCodes.has(term) && !codes?.includes(term)) continue;
    else if (names.some(name => name.startsWith(term))) prefix.push(result);
    else if (names.some(name => name.includes(term)) || description.includes(term)) partial.push(result);
  }
  return [...exact, ...prefix, ...partial];
}
