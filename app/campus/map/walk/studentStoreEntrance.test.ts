import { expect, it } from "vitest";
import { academicEntrances } from "./academicEntrances";
import { moveOnCampus } from "./campusGround";
import { buildings } from "./campusWorld";
import { walkFromBuilding } from "./stops";
import { drawStudentCenterBuilding, studentCenterBuilding } from "./studentCenterBuilding";
import { drawStudentStore, studentStoreEntrance, studentStoreHeight, studentStoreLabels } from "./studentStoreEntrance";
import { walkingGroundHeight } from "./walkSurface";
import { frame, WorldMesh } from "./worldMesh";
import { insideRing } from "./groundMovement";

it("fits the Student Center's registered height and keeps three distinct approaches outside its walls", () => {
  expect(buildings.find(({ id }) => id === studentCenterBuilding.id)?.points).toEqual(studentCenterBuilding.points);
  const mesh = new WorldMesh();
  drawStudentCenterBuilding(mesh);
  const { positions } = mesh.finish();
  const heights = positions.filter((_, i) => i % 3 === 1);
  expect(Math.max(...heights)).toBeCloseTo(16.1, 2);
  for (const expected of [10.87, 14.32]) expect(heights.some(height => Math.abs(height - expected) < 0.01)).toBe(true);

  for (const { approach, door } of [academicEntrances.student, academicEntrances.studentLounge, studentStoreEntrance]) {
    let position = approach[0];
    for (const waypoint of approach.slice(1)) {
      position = moveOnCampus(position, waypoint.x - position.x, waypoint.z - position.z);
      expect(Math.hypot(position.x - waypoint.x, position.z - waypoint.z)).toBeLessThan(0.07);
    }
    expect(insideRing(door.x, door.z, studentCenterBuilding.points)).toBe(false);
  }
});

it("crosses the shop's metal plate and stops outside the glass door", () => {
  expect(walkFromBuilding("student-association")).toBe("student");
  const { approach, door, doorYaw } = studentStoreEntrance;
  const foot = approach[2], rise = approach[3];
  expect(studentStoreHeight(foot.x, foot.z)).toBeCloseTo(0.045);
  expect(walkingGroundHeight(rise.x, rise.z)).toBeGreaterThan(walkingGroundHeight(foot.x, foot.z));
  expect(walkingGroundHeight(rise.x, rise.z)).toBeLessThan(walkingGroundHeight(door.x, door.z));
  expect(walkingGroundHeight(door.x, door.z)).toBeCloseTo(0.177);
  const wall = moveOnCampus(door, Math.sin(doorYaw) * 1.4, Math.cos(doorYaw) * 1.4);
  expect(Math.hypot(wall.x - door.x, wall.z - door.z)).toBeLessThan(0.35);
});

it("shows the small green panel to the left of the front CU letters above the doorway", () => {
  const { door, doorYaw } = studentStoreEntrance;
  const front = studentStoreLabels.filter(({right}) =>
    right[0] * Math.cos(doorYaw) - right[1] * Math.sin(doorYaw) > 0.99);
  const along = ({center: [x,,z]}: typeof front[number]) =>
    (x - door.x) * Math.cos(doorYaw) - (z - door.z) * Math.sin(doorYaw);
  expect(front.sort((a,b) => along(a) - along(b)).map(sign => sign.text)).toEqual(["Nice to", "CU"]);
  for (const sign of front) {
    expect(Math.abs(along(sign)) + sign.width / 2).toBeLessThan(1.2);
    expect(sign.center[1] - sign.height / 2).toBeGreaterThan(2.74);
  }
});

it("places four charging stalls west of the door with a clear path in front of the shop", () => {
  const mesh = new WorldMesh();
  drawStudentStore(mesh);
  const { positions } = mesh.finish();
  const greenPaint: {x: number; z: number}[][] = [];
  for (let i = 0; i < positions.length; i += 9) {
    if ([1,4,7].every(offset => Math.abs(positions[i + offset] - 0.053) < 0.0001))
      greenPaint.push([0,3,6].map(offset => ({x: positions[i+offset], z: positions[i+offset+2]})));
  }
  const {door, doorYaw} = studentStoreEntrance, atDoor = frame(door.x, door.z, doorYaw);
  const point = (u: number, v: number) => {
    const [x, , z] = atDoor(u,0,v+0.45);
    return { x, z };
  };
  for (const center of [-12.94,-10.46,-7.98,-5.5]) {
    const bay = point(center,-4.8);
    expect(greenPaint.some(triangle => insideRing(bay.x,bay.z,triangle))).toBe(true);
    const aisle = point(center,-8.2);
    expect(greenPaint.some(triangle => insideRing(aisle.x,aisle.z,triangle))).toBe(false);
    const bumper = point(center+0.53,-2.54);
    expect(walkingGroundHeight(bumper.x,bumper.z)).toBeCloseTo(0.125);
    const from = point(center,-2.5), post = point(center,-1.70);
    const blocked = moveOnCampus(from,post.x-from.x,post.z-from.z);
    expect(Math.hypot(blocked.x-post.x,blocked.z-post.z)).toBeGreaterThan(0.35);
  }
  const from = point(-3.14,-3.3), bench = point(-3.14,-2.06);
  const blocked = moveOnCampus(from,bench.x-from.x,bench.z-from.z);
  expect(Math.hypot(blocked.x-bench.x,blocked.z-bench.z)).toBeGreaterThan(0.35);
  expect(greenPaint.some(triangle => insideRing(door.x,door.z,triangle))).toBe(false);
});
