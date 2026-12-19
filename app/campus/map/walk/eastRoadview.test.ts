import { expect, it } from "vitest";
import { drawAthleticsPublicLandscape } from "./athleticsPublicLandscape";
import { drawSupplementBuilding } from "./buildingAppearances";
import { moveOnCampus } from "./campusGround";
import { buildings, landmarks, startingView } from "./campusWorld";
import { drawComplexPublicLandscape } from "./complexPublicLandscape";
import { drawEducationCorner } from "./educationCorner";
import { eastGroundHeight } from "./eastGround";
import { museumEntranceLabels } from "./museumEntrance";
import { drawScienceThreeEntrance, drawScienceThreePorticoWall, scienceThreeBuilding, scienceThreeEntranceLabels } from "./scienceThreeEntrance";
import { scienceThreePlanter } from "./scienceThreePlanter";
import { WorldMesh } from "./worldMesh";

function vertices(draw: (mesh: WorldMesh) => void) {
  const mesh = new WorldMesh();
  draw(mesh);
  const { positions, colors } = mesh.finish();
  return Array.from({ length: positions.length / 3 }, (_, n) => {
    const i = n * 3;
    return { x: positions[i], y: positions[i + 1], z: positions[i + 2],
      r: colors[i], g: colors[i + 1], b: colors[i + 2] };
  });
}

it("lowers the summer canopy and separates the field shelter from its light mast", () => {
  const field = vertices(drawAthleticsPublicLandscape);
  expect(field.some(p => p.x < -24 && p.x > -40 && p.z > 368 && p.z < 376 &&
    p.y > 2 && p.y < 3.1 && p.g > p.r)).toBe(true);
  const roof = field.filter(p => p.x > -12 && p.x < 2 && p.z > 365 && p.z < 379 && p.r > 170);
  expect(roof.some(p => p.y > 4.5)).toBe(true);
  expect(roof.some(p => p.y < 0.1)).toBe(true);
  expect(field.some(p => p.x < -14 && p.x > -19 && p.z > 368 && p.z < 375 && p.y > 6)).toBe(true);
  expect(moveOnCampus({ x: -5.4, z: 370.4 }, 0, 2.15).z).toBeLessThan(372);
});

it("ends the two glazed passages at stone and sets narrow windows beyond the return", () => {
  const walls = vertices(mesh => {
    for (const section of buildings.filter(b => b.id === 381133971 || b.id === 381133972)) {
      mesh.batch("solid", section.points[0]);
      drawSupplementBuilding(mesh, section);
    }
  });
  const glass = walls.filter(p => p.b > p.r + 15 && p.y > 3.6 && p.y < 16);
  expect(glass.some(p => p.x > 25 && p.x < 29 && p.z < 405)).toBe(false);
  expect(glass.some(p => p.x > 27 && p.x < 33 && p.z > 413 && p.z < 418)).toBe(true);
  expect(glass.some(p => p.x > 54 && p.z > 440 && p.z < 449)).toBe(false);
  expect(glass.some(p => p.x > 51 && p.z > 450 && p.z < 455)).toBe(true);
  expect(walls.some(p => p.x > 54 && p.z > 440 && p.z < 449 && p.r > 135)).toBe(true);
  expect(walls.some(p => p.x > 53 && p.z < 430 && p.y > 12 && p.r > 145 && p.g > 140)).toBe(true);
  expect(eastGroundHeight(55, 417)).toBeCloseTo(0.061);
  expect(eastGroundHeight(57, 422)).toBeCloseTo(0.061);
});

it("frames the museum sign and door on a phone and keeps Yohan's old approach accessible", () => {
  const { x, z, yaw } = startingView("museum");
  const [east, , north] = museumEntranceLabels[0].center;
  for (const p of [landmarks.museum, { x: east, z: north }]) {
    expect(Math.cos(Math.atan2(p.x - x, p.z - z) - yaw)).toBeGreaterThan(Math.cos(Math.PI / 6));
  }
  const john = startingView("john");
  const old = moveOnCampus(john, 55.3 - john.x, 405.8 - john.z);
  expect(old.x).toBeCloseTo(55.3);
  expect(old.z).toBeCloseTo(405.8);
  const stop = landmarks.john;
  expect(Math.cos(Math.atan2(stop.x - john.x, stop.z - john.z) - john.yaw)).toBeGreaterThan(Math.cos(Math.PI / 6));
});

it("keeps the Science III transoms above the name beam and leaves the west brick wall blind", () => {
  const [, , far, corner, , start, end] = scienceThreeBuilding.points;
  const face = vertices(mesh => {
    mesh.batch("solid", corner);
    expect(drawScienceThreePorticoWall(mesh, corner, far)).toBe(true);
    drawScienceThreeEntrance(mesh);
  });
  const [, nameY] = scienceThreeEntranceLabels[0].center;
  expect(face.some(p => p.x < 81 && p.z > 455 && p.y > nameY && p.y < 7 && p.b > p.r + 18)).toBe(true);
  const top = face.filter(p => p.y > 16 && p.y < 19 && p.b > p.r + 15);
  expect(top.some(p => p.x < 78)).toBe(true);
  expect(top.some(p => p.x > 130)).toBe(true);
  const brick = vertices(mesh => {
    mesh.batch("solid", corner);
    expect(drawScienceThreePorticoWall(mesh, start, end)).toBe(true);
  });
  expect(brick.every(p => p.r > p.g)).toBe(true);
  const a = scienceThreePlanter.points[0];
  const p = moveOnCampus({ x: a.x - 2, z: a.z + 1 }, 2.4, 1.8);
  expect(p.x).toBeLessThan(a.x - 1);
});

it("turns the vertical glazing around the corner above the Science III porch", () => {
  const [, , far, corner, nearWall] = scienceThreeBuilding.points;
  const yaw = Math.atan2(far.x - corner.x, far.z - corner.z);
  const front = vertices(mesh => {
    mesh.batch("solid", corner);
    drawScienceThreePorticoWall(mesh, corner, nearWall);
  });
  const jambs = new Set<number>();
  for (const p of front) {
    const u = (p.x - corner.x) * Math.cos(yaw) - (p.z - corner.z) * Math.sin(yaw);
    if (u <= -4.68 || p.b - p.r < 20) continue;
    expect(p.y).toBeGreaterThan(7);
    jambs.add(Math.round(100 * u));
  }
  expect(jambs.size).toBe(6);
});

it("places the blue disc and the separate dark arrow above the Education planting edge", () => {
  const corner = vertices(drawEducationCorner);
  const blue = corner.filter(p => p.b - p.r > 80);
  expect(blue.length).toBeGreaterThan(20);
  expect(blue.every(p => p.x > 50 && p.x < 54 && p.z > 482 && p.z < 485 && p.y > 1.7)).toBe(true);
  expect(corner.some(p => p.y > 2.7 && p.r < 45 && p.g < 55)).toBe(true);
});

it("keeps the TS15 pavement open below the upper link and stops at both solid walls", () => {
  const route = [
    { x: 27.62, z: 400.39 }, { x: 28.38, z: 405.4 }, { x: 29.22, z: 411.9 },
    { x: 29.65, z: 416.05 }, { x: 29.1, z: 419.8 }, { x: 24.5, z: 422.4 },
  ];
  let p = route[0];
  for (const target of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
    p = moveOnCampus(p, target.x - p.x, target.z - p.z);
    expect(Math.hypot(p.x - target.x, p.z - target.z)).toBeLessThan(0.01);
  }
  const outlets = vertices(drawComplexPublicLandscape).filter(p => p.x > 23 && p.x < 24 &&
    p.z > 406 && p.z < 407 && p.r > p.g + 40);
  expect(outlets.some(p => p.y < 0.55)).toBe(true);
  expect(outlets.some(p => p.y > 0.65)).toBe(true);
  const stop = moveOnCampus({x: 24.6, z: 405.63}, -1.3, 1.3);
  expect(Math.hypot(stop.x - 23.3, stop.z - 406.93)).toBeGreaterThan(0.55);
  for (const { x, z } of route.slice(1, 4)) expect(eastGroundHeight(x, z)).toBeCloseTo(0.061);
  expect(moveOnCampus(route[2], 5, 0).x).toBeLessThan(31.3);
  expect(moveOnCampus(route[2], -5, 0).x).toBeGreaterThan(26);
});
