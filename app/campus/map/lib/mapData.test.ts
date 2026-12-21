import { expect, it } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { buildings, searchFacilities, searchWalkPlaces } from "./mapData";
import { formatMapFloor } from "./mapI18n";
import { directories } from "../walk/stops";

it.each([
  ["솔로몬 광장", "solomon"], ["셔틀 버스", "shuttle"], ["후문", "eastGate"], ["East-GATE", "eastGate"],
  ["제명호 산책로", "lake"], ["Main Gate", "gate"], ["운동장", "futsal"], ["SAY 지름길", "samuelSayPath"],
  ["제３과학관 주차장", "scienceThreeParking"], ["Lake Pavilion", "lakePavilion"],
  ["３과학관 주차장", "scienceThreeParking"], ["1과학관 안뜰", "scienceOneCourtyard"],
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

it("finds each published room independently in ranges, lists and subrooms", () => {
  const groups = [
    ["rodem", "A동 손님방(101~104호)", ["101", "102", "103", "104"]],
    ["rodem", "A동 손님방(201~204호)", ["201", "202", "203", "204"]],
    ["salem", "손님방(B104~B106호)", ["B104", "B105", "B106"]],
    ["zion", "손님방(103~106호)", ["103", "104", "105", "106"]],
    ["practice-center-1", "전산교육실 (308~310호)", ["308", "309", "310"]],
    ["practice-center-1", "오픈버스 스튜디오(5010·5014호)", ["5010", "5014"]],
    ["practice-center-1", "오픈테크트리(5015~5016호)", ["5015", "5016"]],
    ["food-nutrition-room", "손님방(201~204호)", ["201", "202", "203", "204"]],
    ["greenhouse", "온실 조교사무실(101-1호)", ["101-1"]],
  ] as const;
  for (const [id, name, rooms] of groups) {
    for (const room of rooms) {
      for (const query of [room, room + "호", room + "호실", "Room " + room, "Rm. " + room]) {
        const hits = searchFacilities(query).filter(r => r.building.id === id && r.facility?.name === name);
        expect(hits, query).toHaveLength(1);
      }
    }
  }
  expect(searchFacilities("5011호").map(r => r.facility?.name)).toEqual(["(주)신잼과학(5011호)"]);
  expect(searchFacilities("온실 101호")).toEqual([]);
  expect(searchFacilities("온실 1011호")).toEqual([]);
  expect(searchFacilities("살렘관 105호")).toEqual([]);
});

it.each([
  ["제1실습관 401호", "컴퓨터공학부 사무실(401호)"],
  ["1실습관 401호", "컴퓨터공학부 사무실(401호)"],
  ["1실습관 401 - 4층", "컴퓨터공학부 사무실(401호)"],
  ["Practice Center 1 Room 401 – 4 F", "컴퓨터공학부 사무실(401호)"],
  ["103호 1과학관", "식품영양학과 사무실(103호)"],
  ["2과학관 407호", "생명과학과 사무실(407호)"],
  ["3과학관 우체국", "우체국"],
  ["3과학관 B 1층 우체국", "우체국"],
  ["Science Hall 3 B 1 F Post Office", "우체국"],
  ["Practice Center 1 Floor 4 Room 401", "컴퓨터공학부 사무실(401호)"],
  ["4th Floor Practice Center 1 Rm. 401", "컴퓨터공학부 사무실(401호)"],
  ["4th Floor 1실습관 Rm. 401", "컴퓨터공학부 사무실(401호)"],
  ["1st Floor 1과학관 103호", "식품영양학과 사무실(103호)"],
  ["살렘관 B 105호 B1층", "손님방(B104~B106호)"],
  ["Salem Hall RoomB105 B 1F", "손님방(B104~B106호)"],
  ["온실 101 - 1호", "온실 조교사무실(101-1호)"],
  ["Greenhouse Room 101–1", "온실 조교사무실(101-1호)"],
  ["제1실습관 401호 컴퓨터공학부", "컴퓨터공학부 사무실(401호)"],
  ["컴퓨터공학부 제1실습관 401호", "컴퓨터공학부 사무실(401호)"],
  ["제1실습관 401호 4층", "컴퓨터공학부 사무실(401호)"],
  ["제1실습관 5011호실", "(주)신잼과학(5011호)"],
  ["창업보육센터 호실 5011", "(주)신잼과학(5011호)"],
  ["제1실습관 ５０１１ 호 실", "(주)신잼과학(5011호)"],
  ["Room No. 5011 Practice Center 1", "(주)신잼과학(5011호)"],
  ["컴퓨터공학부 401호실 제1실습관 4층", "컴퓨터공학부 사무실(401호)"],
  ["학생회관 CU 1층", "매점(CU편의점)"],
  ["학생회관 １층 ＣＵ", "매점(CU편의점)"],
  ["1F CU Student Center", "매점(CU편의점)"],
  ["Practice Center 1 Room 401 4F", "컴퓨터공학부 사무실(401호)"],
  ["401 4F Practice Center 1", "컴퓨터공학부 사무실(401호)"],
  ["살렘관 B105호실 지하 1층", "손님방(B104~B106호)"],
  ["Salem Hall Guest Rooms B105 B1", "손님방(B104~B106호)"],
  ["SAY 별동 지하", "음악학과 연습실(5실)"],
  ["지하층 연습실 SAY 별동", "음악학과 연습실(5실)"],
  ["SAY Annex Basement", "음악학과 연습실(5실)"],
  ["Basement SAY Annex Practice", "음악학과 연습실(5실)"],
  ["제1실습관 컴퓨터공학부", "컴퓨터공학부 사무실(401호)"],
  ["Practice Center 1 4F Room 401", "컴퓨터공학부 사무실(401호)"],
  ["IRB 402호", "생명윤리위원회(IRB, 402호)"],
  ["백주년기념관 IRB 402호", "생명윤리위원회(IRB, 402호)"],
  ["Centennial Hall IRB 402", "생명윤리위원회(IRB, 402호)"],
  ["Room 401 Practice Building 1", "컴퓨터공학부 사무실(401호)"],
  ["제１실습관３층３０９호", "전산교육실 (308~310호)"],
  ["창업보육센터 오픈버스 5014호", "오픈버스 스튜디오(5010·5014호)"],
  ["학생회관 1층 CU", "매점(CU편의점)"],
  ["Salem Hall B1 Room B105", "손님방(B104~B106호)"],
  ["살렘관 지하 1층 손님방", "손님방(B104~B106호)"],
  ["식영관 203호", "손님방(201~204호)"],
  ["제1과학관 204호", "화학생명과학과 사무실(204호)"],
  ["제2과학관 407호", "생명과학과 사무실(407호)"],
  ["제1실습관 405호", "빅데이터클라우드공학과 조교실(405호)"],
  ["창조과학실", "박물관 - 특별전시실"],
])("resolves %s to the original facility row", (query, name) => {
  expect(searchFacilities(query).map(r => r.facility?.name)).toEqual([name]);
});

it("matches abbreviated building names on either side of the facility name", () => {
  const numbered = buildings.filter(b => /^제\d/.test(b.name));
  expect(numbered).toHaveLength(4);
  for (const building of numbered) {
    const short = building.name.split("/")[0].slice(1);
    for (const floor of building.floors) {
      for (const item of floor.facilities) {
        for (const query of [`${short} ${item.name}`, `${item.name} ${short}`]) {
          expect(searchFacilities(query).some(r => r.facility === item), query).toBe(true);
        }
      }
    }
  }
});

it("keeps basement and above-ground floor searches separate across spellings", () => {
  for (const building of buildings) {
    for (const floor of building.floors) {
      if (typeof floor.floor !== "number") continue;
      const n = Math.abs(floor.floor);
      const forms = floor.floor < 0
        ? [`B${n}층`, `B ${n}층`, `B ${n}F`, `B ${n} F`, `Floor B${n}`]
        : [`${n} F`, `Floor ${n}`];
      for (const form of forms) {
        const query = `${building.name} ${form}`;
        expect(searchFacilities(query).map(r => r.facility), query).toEqual(floor.facilities);
      }
    }
  }
});

it("requires all location filters to match without guessing a room or floor", () => {
  expect(searchFacilities("제1실습관 2층 309호")).toEqual([]);
  for (const term of ["SAY 별동 지하 1층", "SAY Annex B1", "SAY Annex 1F", "SAY 별동 101호실",
    "살렘관 105호실 지하", "온실 101호실", "제1실습관 309호실 2층", "Room 401 Practice Center 1 3F",
    "SAY 별동 B 1층", "SAY Annex Floor B1", "2과학관 103호", "1실습관 401호 3 F", "온실 101–2호",
    "살렘관 B 105호 1 F", "3과학관 B2층 우체국"]) {
    expect(searchFacilities(term), term).toEqual([]);
  }
  expect(searchFacilities("에덴관 1층 독서실")).toEqual([]);
  expect(searchFacilities("제1실습관 405호 컴퓨터공학부")).toEqual([]);
  expect(searchFacilities("제1과학관 407호")).toEqual([]);
  expect(searchFacilities("바울관 201호")).toHaveLength(2);
  expect(searchFacilities("Room 401").map(r => r.building.id)).toEqual(["baekjuyeon", "practice-center-1"]);
  expect(new Set(searchFacilities("여학생생활관 2층").map(r => r.building.id))).toEqual(new Set(["eden", "beniuel"]));
});

it.each(["ko", "en"] as const)("finds the same %s row in every order of building, floor and name", locale => {
  const text = getDictionary(locale).pages.map;
  for (const building of buildings) {
    const title = locale === "ko" ? building.name : building.nameEn;
    for (const floor of building.floors) {
      const level = floor.floor === "unassigned" ? "" : formatMapFloor(floor.floor, locale, text);
      for (const facility of floor.facilities) {
        const label = locale === "ko" ? facility.name : facility.nameEn;
        for (const pair of [[title, label], [label, title]]) {
          const queries = [pair.join(" ")];
          if (level) {
            queries.push([level, ...pair].join(" "), [pair[0], level, pair[1]].join(" "), [...pair, level].join(" "));
          }
          for (const query of queries) {
            expect(searchFacilities(query).some(r => r.facility === facility), query).toBe(true);
          }
        }
      }
    }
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
  ["practice-center-1", 1, "마케트로닉스실험실", "메카트로닉스실험실", "Mechatronics Lab"],
  ["practice-center-1", 2, "전기저자기초실습실", "전기전자기초실습실", "Basic Electrical and Electronics Lab"],
  ["design", 1, "컴퓨터크래픽디자인실", "컴퓨터그래픽디자인실", "Computer Graphics Design Lab"],
  ["science-1", 1, "식품여양학과 사무실", "식품영양학과 사무실(103호)", "Department of Food and Nutrition Office (Room 103)"],
  ["science-3", 4, "역제학연구실", "약제학연구실", "Pharmaceutics Research Lab"],
] as const)("preserves the source spelling as a search alias at %s, floor %s", (id, level, original, name, nameEn) => {
  const result = searchFacilities(original)[0];
  expect(result).toMatchObject({ building: { id }, floor: { floor: level }, facility: { name, nameEn } });
  expect(result.facility?.aliases).toContain(original);
  expect(result.floor?.description).toContain(name);
  expect(result.floor?.description).not.toContain(original);
  for (const query of [name, nameEn, `${result.building.name} ${original} ${level}층`]) {
    expect(searchFacilities(query)[0].facility, query).toBe(result.facility);
  }
});

it("keeps partial labels and room 103 scoped to the corresponding directory entry", () => {
  expect(searchFacilities("전기·전자 기초 실습실")[0].facility?.name).toBe("전기전자기초실습실");
  expect(searchFacilities("컴퓨터 그래픽 디자인실")[0].facility?.name).toBe("컴퓨터그래픽디자인실");
  expect(searchFacilities("약제학실")[0].facility?.name).toBe("약제학연구실");
  const office = searchFacilities("식품영양학과 사무실")[0].facility;
  for (const query of ["제1과학관 103호실", "제1과학관 식품여양학과 사무실 103호", "Science Hall 1 Room No. 103", "Department of Food and Nutrition Office"]) {
    expect(searchFacilities(query).map(row => row.facility), query).toEqual([office]);
  }
  expect(searchFacilities("식영과 조교실")[0].facility).not.toBe(office);
  expect(searchFacilities("제1과학관 식영과 조교실 103호")).toEqual([]);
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
  expect(floors.flatMap(f => f.facilities)).toHaveLength(498);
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
