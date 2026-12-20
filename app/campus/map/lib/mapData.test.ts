import { expect, it } from "vitest";
import { buildings, searchFacilities } from "./mapData";

it("keeps the full bilingual directory searchable by building, floor and exact facility", () => {
  const floors = buildings.flatMap(b => b.floors);
  expect(buildings).toHaveLength(40);
  expect(floors).toHaveLength(111);
  expect(floors.filter(f => !f.facilities.length)).toHaveLength(13);
  expect(floors.flatMap(f => f.facilities)).toHaveLength(378);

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
