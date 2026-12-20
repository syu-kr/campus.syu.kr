import { expect, it } from "vitest";
import { buildings, searchFacilities, searchWalkPlaces } from "./mapData";
import { directories } from "../walk/stops";

it.each([
  ["솔로몬 광장", "solomon"], ["셔틀 버스", "shuttle"], ["후문", "eastGate"], ["East-GATE", "eastGate"],
  ["제명호 산책로", "lake"], ["Main Gate", "gate"], ["운동장", "futsal"], ["SAY 지름길", "samuelSayPath"],
  ["제３과학관 주차장", "scienceThreeParking"], ["Lake Pavilion", "lakePavilion"],
])("finds the outdoor alias %s before partial matches", (query, place) => {
  expect(searchWalkPlaces(query).exact).toEqual([place]);
});

it.each([
  ["학생지원처", "student-association", 3, "학생처(301호)"],
  ["Career Development Center", "student-association", 2, "취업진로지원센터"],
  ["사무처", "baekjuyeon", 1, "사무처(106호)"],
  ["대학원 교학팀", "baekjuyeon", 1, "대학원 교학팀(101호)"],
  ["상담심리학과", "international-education", 1, "상담심리학과 사무실(122호)"],
] as const)("only shows the verified office for %s", (query, id, floor, name) => {
  expect(searchFacilities(query).map(r => [r.building.id, r.floor?.floor, r.facility?.name]))
    .toEqual([[id, floor, name]]);
});

it("covers the published incubator rooms without carrying over the previous tenant list", () => {
  const floor = buildings.find(b => b.id === "practice-center-1")!.floors.find(f => f.floor === 5)!;
  expect(floor.directoryAsOf).toBe("2025-07-16");
  expect(floor.facilities).toHaveLength(18);
  const rooms = floor.facilities.flatMap(item => item.name.match(/50\d\d/g) ?? []);
  expect(rooms.sort()).toEqual(Array.from({ length: 20 }, (_, i) => String(5002 + i)));
  expect(searchFacilities("에이엠디 랩")).toEqual([]);
  expect(searchFacilities("5014")[0].facility?.name).toContain("오픈버스 스튜디오");
});

it("does not send museum visitors to the old library location", () => {
  for (const query of ["박물관", "Museum"]) {
    expect(new Set(searchFacilities(query).map(r => r.building.id))).toEqual(new Set(["museum"]));
  }
});

it.each([
  ["  제 １ 실습관 ", "practice-center-1"],
  ["practice-building 1", "practice-center-1"],
  ["아트앤디자인관", "art-design"],
  ["식영실습관", "food-nutrition-room"],
  ["어린이집 아름동", "childcare-arum"],
  ["어린이집 다움동", "childcare-daeum"],
])("finds %s by its normalized name or walk alias", (query, id) => {
  expect(searchFacilities(query)[0].building.id).toBe(id);
});

it.each([
  ["메카트로닉스실험실", "마케트로닉스실험실"],
  ["전기·전자 기초 실습실", "전기저자기초실습실"],
  ["컴퓨터 그래픽 디자인실", "컴퓨터크래픽디자인실"],
  ["식품영양학과 사무실", "식품여양학과 사무실"],
  ["약제학연구실", "역제학연구실"],
])("ranks the exact alias %s first and preserves the original row", (query, original) => {
  expect(searchFacilities(query)[0].facility?.name).toBe(original);
});

it("ignores punctuation-only input and keeps short codes out of unrelated words", () => {
  expect(searchFacilities(" (&) ")).toEqual([]);
  expect(searchFacilities(" c.u. ").map(r => r.facility?.name)).toEqual(["매점(CU편의점)"]);
  expect(searchFacilities("faculty").some(r => r.building.id === "foreign-professor-residence")).toBe(true);
  expect(searchFacilities("약제학연구실")[1].facility?.name).toBe("생물약제학연구실");
});

it("only assigns facility entrances within their own building and known floor", () => {
  for (const building of buildings) {
    for (const floor of building.floors) {
      for (const { walkStart } of floor.facilities) {
        if (!walkStart) continue;
        expect(directories[walkStart]).toBe(building.id);
        expect(floor.floor).not.toBe("unassigned");
      }
    }
  }
});

it("keeps the full bilingual directory searchable by building, floor and exact facility", () => {
  const floors = buildings.flatMap(b => b.floors);
  expect(buildings).toHaveLength(40);
  expect(floors.filter(f => f.floor !== "unassigned")).toHaveLength(134);
  expect(floors.filter(f => !f.facilities.length)).toHaveLength(0);
  expect(floors.flatMap(f => f.facilities)).toHaveLength(496);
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
