import buildingData from "../data/buildings.json";

export interface Facility {
  id: string;
  name: string;
  nameEn?: string;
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

// 시설 및 건물명 검색 함수
export function searchFacilities(query: string): Array<{
  building: Building;
  floor?: Floor;
  facility?: Partial<Facility>;
}> {
  const queryLower = query.toLowerCase();
  const results: Array<{
    building: Building;
    floor?: Floor;
    facility?: Partial<Facility>;
  }> = [];
  // 건물을 먼저 표시하되, 건물명과 같은 시설도 해당 층으로 이동할 수 있게 남긴다.
  buildings.forEach((building) => {
    if (building.name.toLowerCase().includes(queryLower) ||
        building.nameEn?.toLowerCase().includes(queryLower) ||
        building.aliases?.some(alias => alias.toLowerCase().includes(queryLower))) {
      results.push({ building });
    }
  });

  buildings.forEach((building) => {
    building.floors.forEach((floor) => {
      floor.facilities.forEach((facility) => {
        if (
          facility.name.toLowerCase().includes(queryLower) ||
          facility.nameEn?.toLowerCase().includes(queryLower) ||
          facility.description?.toLowerCase().includes(queryLower)
        ) {
          results.push({
            building,
            floor,
            facility,
          });
        }
      });
    });
  });

  return results;
}
