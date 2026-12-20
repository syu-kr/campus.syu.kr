import { expect, it } from "vitest";
import { buildings, searchFacilities } from "./mapData";

it("keeps the full bilingual directory searchable by building, floor and exact facility", () => {
  const floors = buildings.flatMap(b => b.floors);
  expect(buildings).toHaveLength(40);
  expect(floors.filter(f => f.floor !== "unassigned")).toHaveLength(134);
  expect(floors.filter(f => !f.facilities.length)).toHaveLength(0);
  expect(floors.flatMap(f => f.facilities)).toHaveLength(490);
  expect(floors.filter(f => f.floor === "unassigned").flatMap(f => f.facilities)).toHaveLength(9);
  expect(buildings.filter(b => !b.floors.length).map(b => b.id)).toEqual([
    "foreign-professor-residence", "childcare-arum", "childcare-daeum",
  ]);

  function checkName(name: string, en?: string) {
    expect(en, name).toMatch(/[a-z]/i);
    expect(en, name).not.toMatch(/\p{Script=Hangul}/u);
    expect(en?.match(/\d+/g), name).toEqual(name.match(/\d+/g));
  }

  for (const building of buildings) {
    checkName(building.name, building.nameEn);
    for (const query of [building.name, building.nameEn!]) {
      expect(searchFacilities(query).some(r => r.building === building && !r.facility), query).toBe(true);
    }
    for (const floor of building.floors) {
      for (const facility of floor.facilities) {
        checkName(facility.name, facility.nameEn);
        for (const query of [facility.name, facility.nameEn!]) {
          const match = searchFacilities(query).some(r =>
            r.building === building && r.floor === floor && r.facility === facility);
          expect(match, `${building.id} ${floor.floor}F ${query}`).toBe(true);
        }
      }
    }
  }
});

it("distinguishes the annex, guest rooms and departmental locations from similarly named venues", () => {
  const locations = (name: string) => searchFacilities(name)
    .filter(r => r.facility?.name === name)
    .map(r => [r.building.id, r.floor?.floor]);
  expect(locations("음악학과 연습실(5실)")).toEqual([["say-annex", "basement"]]);
  expect(locations("SAY")).toEqual([["multipurpose", 1]]);
  expect(locations("A동 손님방(101~104호)")).toEqual([["rodem", 1]]);
  expect(locations("손님방(103호)")).toEqual([["food-nutrition-room", 1]]);
  expect(locations("손님방 공용 주방")).toEqual([["rodem", "unassigned"], ["food-nutrition-room", "unassigned"]]);
  expect(locations("온실 조교사무실(101-1호)")).toEqual([["greenhouse", 1]]);
  expect(locations("식물생리실험실(204호)")).toEqual([["greenhouse", 2]]);
  expect(locations("연구지원실(301호)")).toEqual([["greenhouse", 3]]);
  expect(locations("SU인권센터 양성평등팀(103호)")).toEqual([["counseling-center", 1]]);
  expect(locations("집단상담실")).toEqual([["counseling-center", 2]]);
  expect(locations("목공실습실")).toEqual([["woodworking", 1]]);
  expect(locations("실험동물실")).toEqual([["experimental-animal", 1]]);
});

it("keeps the former Peniel Hall name searchable and separates basement amenities from the ground floor", () => {
  for (const query of ["브니엘관(대학원생생활관)", "Peniel Hall (Graduate Student Residence)"]) {
    expect(searchFacilities(query)[0].building.name).toBe("브니엘관(여학생생활관)");
  }
  expect(searchFacilities("Parcel Storage Room").map(r => [r.building.id, r.floor?.floor])).toEqual([
    ["eden", "unassigned"], ["beniuel", -1], ["salem", -1], ["zion", 1],
  ]);
});
