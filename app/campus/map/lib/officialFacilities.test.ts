import { expect, it } from "vitest";
import { searchFacilities } from "./mapData";

it.each([
  ["메이커스페이스", "SU Makerspace", "practice-center-1", 1, 101],
  ["인권지원팀", "Human Rights Support Team", "baekjuyeon", 2, 207],
  ["양성평등팀", "Gender Equality Team", "counseling-center", 1, 103],
  ["브랜드전략본부", "Brand Strategy Headquarters", "baekjuyeon", 3, 308],
  ["생명윤리위원회", "Institutional Review Board", "baekjuyeon", 4, 402],
  ["산학협력단", "Industry-University Cooperation Foundation", "baekjuyeon", 4, 403],
  ["AI융합교육원", "AI Convergence Education Institute", "paul", 1, 107],
  ["글로컬사회혁신원", "Glocal Social Innovation Institute", "paul", 1, 111],
  ["예비군대대", "Reserve Forces Battalion", "student-association", 2, 208],
  ["식품영양학과 사무실", "Department of Food and Nutrition Office", "science-1", 1, 103],
  ["이명준홀", "Lee Myeong-jun Hall", "theology", -1, null],
] as const)("locates %s by either name without requiring a room number", (ko, en, id, floor, room) => {
  const results = searchFacilities(ko);
  expect(results).toHaveLength(1);
  expect(searchFacilities(en)).toEqual(results);
  expect(results[0]).toMatchObject({ building: { id }, floor: { floor } });
  if (room !== null) {
    expect(results[0].facility?.name).toContain(`${room}호`);
    expect(results[0].facility?.nameEn).toContain(`Room ${room}`);
  }
});
