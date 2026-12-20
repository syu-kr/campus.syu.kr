import { expect, it } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { buildings, searchFacilities, searchWalkPlaces, walkFromSelection } from "./lib/mapData";
import { landmarks, startingView } from "./walk/campusWorld";
import { destinations, directories, resolveWalkStart, walkFromBuilding } from "./walk/stops";
import { walkingGroundHeight } from "./walk/walkSurface";
import { wayfindingLabels } from "./walk/wayfinding";

const ko = getDictionary("ko").pages.map.walk;
const en = getDictionary("en").pages.map.walk;

it("connects every bilingual pin and facility result to its own walk approach", () => {
  const ids = buildings.map(b => b.id);
  expect(new Set(ids).size).toBe(40);
  expect(new Set(Object.values(directories))).toEqual(new Set(ids));
  const overrides: string[] = [];
  for (const building of buildings) {
    const id = building.id;
    const pin = walkFromBuilding(id)!;
    expect(directories[resolveWalkStart(pin)!], id).toBe(id);
    for (const name of [building.name, building.nameEn!, ...(building.aliases ?? [])]) {
      expect(searchFacilities(name).some(r => r.building === building && !r.facility), name).toBe(true);
    }
    for (const [floorIndex, floor] of building.floors.entries()) {
      for (const [facilityIndex, facility] of floor.facilities.entries()) {
        const selection = { buildingId: id, facility: { floorIndex, facilityIndex } };
        const start = resolveWalkStart(walkFromSelection(id, selection));
        expect(start, facility.name).toBe(facility.walkStart ?? pin);
        expect(directories[start!], facility.name).toBe(id);
        if (facility.walkStart) overrides.push(facility.walkStart);
        for (const alias of facility.aliases ?? []) {
          expect(searchFacilities(alias).some(r => r.facility === facility), alias).toBe(true);
        }
      }
    }
  }
  expect(overrides.sort()).toEqual([
    "danielParking", "danielParking", "kindergarten", "scienceThreeParking", "scienceTwoAnnex",
    "scienceTwoAnnex", "studentLounge", "studentStore", "theologyBasement",
  ]);
  expect(resolveWalkStart(["hall", "scienceTwoWest"])).toBeUndefined();
  expect(resolveWalkStart("missing")).toBeUndefined();
});

it("finds each walk label through a pin or a direct link in both languages", () => {
  for (const locale of [ko, en]) {
    for (const id of destinations) {
      const label = locale[id];
      const direct = searchWalkPlaces(label).exact;
      const pins = searchFacilities(label).filter(r => !r.facility).map(r => walkFromBuilding(r.building.id));
      expect([...direct, ...pins], label).toContain(id);
      expect(resolveWalkStart(id)).toBe(id);
    }
    expect(searchWalkPlaces(locale.gate).exact).toEqual(["gate"]);
    for (const id of ["hall", "library", "practice"] as const) {
      expect(wayfindingLabels.some(sign => sign.text === locale[id]), locale[id]).toBe(true);
    }
  }
});

it("preserves the nine unassigned facilities separately from numbered floors", () => {
  const unknown = buildings.flatMap(b => b.floors.filter(f => f.floor === "unassigned")
    .flatMap(f => f.facilities.map(item => [b.id, item.name])));
  expect(unknown).toEqual([
    ["eden", "독서실"], ["eden", "그룹토의실"], ["eden", "휴게실"], ["eden", "택배보관실"],
    ["rodem", "손님방 공용 주방"], ["salem", "예배실"], ["zion", "당구장"], ["zion", "탁구장"],
    ["food-nutrition-room", "손님방 공용 주방"],
  ]);
});

it("keeps the reviewed start table in sync with pins, camera poses and landmarks", async () => {
  const starts = ["gate", ...destinations] as const;
  expect(new Set(starts).size).toBe(starts.length);
  expect(starts).toHaveLength(85);
  const rows = starts.map(id => {
    const place = resolveWalkStart(id);
    const { x, z, yaw, pitch } = startingView(place);
    const camera = [x, z, walkingGroundHeight(x, z) + 1.8, yaw, pitch];
    expect(camera.every(Number.isFinite), id).toBe(true);
    const pin = buildings.find(b => walkFromBuilding(b.id) === id);
    const end = place ? landmarks[place] : undefined;
    const goal = end ? [end.x, end.z].map(n => n.toFixed(3)).join(", ") : "—";
    return [id, ko[id], en[id], pin?.id ?? "—",
      ...camera.map((n, i) => n.toFixed(i < 3 ? 3 : 6)), goal].join(" | ");
  });
  const table = [
    "# 3D 산책 출발점 대조표",
    "",
    "정문은 기본 시점이다. 건물 핀 열에는 기본 출발점이 연결된 지도 ID만 표시한다.",
    "정문 기준 동쪽이 +x, 북쪽이 +z다. 거리는 m, 방향과 상하각은 rad이며 눈높이는 지면에서 1.8m를 더한 값이다.",
    "과거 좌표와 갱신 방법은 [공간 자료](../app/campus/map/walk/DATA.md)를 참조한다.",
    "",
    "| ID | 한국어 | English | 건물 핀 | x | z | 눈높이 y | 방향 | 상하각 | 목표 x, z |",
    "| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |",
    ...rows.map(row => `| ${row} |`),
    "",
  ].join("\n");
  await expect(table).toMatchFileSnapshot("../../../docs/CAMPUS_WALK_STARTS.md");
});
