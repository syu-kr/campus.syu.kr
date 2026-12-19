import { expect, it } from "vitest";
import { academicEntranceLabels, academicEntrances, drawAcademicEntrances } from "./academicEntrances";
import { drawAuditoriumBuilding } from "./auditoriumBuilding";
import { drawSupplementBuilding } from "./buildingAppearances";
import { drawAuditoriumSouthwest, southwestFootprints } from "./auditoriumSouthwest";
import { drawAuditoriumNorthwestLandscape } from "./auditoriumLandscape";
import { drawAvenue } from "./avenue";
import { moveOnCampus } from "./campusGround";
import { buildings, roads } from "./campusWorld";
import { drawEastParking, northCourtKerbHeight } from "./eastParking";
import { distanceToEdge } from "./groundMovement";
import { drawEdenEntrance } from "./edenEntrance";
import { edenCurbX, edenParkingX } from "./edenRoad";
import { drawMusicEntrance } from "./musicEntrance";
import { drawMusicParkingLandscape } from "./musicParkingLandscape";
import { drawRodemNorthBuilding, rodemB } from "./rodemEntrance";
import { drawPracticeGreenhouseLandscape } from "./practiceGreenhouseLandscape";
import { drawSamuelRearRamp } from "./samuelRearRamp";
import { drawScienceOneBendLandscape } from "./scienceOneBendLandscape";
import { terrainHeight } from "./terrain";
import { pavementHeightAt } from "./walkSurface";
import { musicBuilding } from "./westAcademicGeometry";
import { drawWestComplexEntrances, hallForestEdge } from "./westComplexEntrances";
import { drawWestMemorialExterior } from "./westBuildingExteriors";
import { drawWestDormExterior, penielBuildingId, salemBuildingId } from "./westDormExteriors";
import { edenBuilding } from "./westernResidenceGeometry";
import { drawWestGround, westGroundLabels } from "./westGround";
import { drawWestParking } from "./westParking";
import { WorldMesh } from "./worldMesh";
import { drawZionWestEntrance } from "./zionWestEntrance";

function vertices(...draw: ((mesh: WorldMesh) => void)[]) {
  const mesh = new WorldMesh();
  for (const part of draw) part(mesh);
  const { positions, colors } = mesh.finish();
  return Array.from({ length: positions.length / 3 }, (_, n) => {
    const i = n * 3;
    return { x: positions[i], y: positions[i + 1], z: positions[i + 2],
      r: colors[i], g: colors[i + 1], b: colors[i + 2] };
  });
}

it("keeps the southwest spiral closed beside a paved low doorway and separate fork board", () => {
  const all = vertices(drawAuditoriumSouthwest, drawAuditoriumNorthwestLandscape);
  const stair = southwestFootprints[0].points;
  const x = (stair[0].x + stair[6].x) / 2, z = (stair[0].z + stair[6].z) / 2;
  const heights = all.filter(p => Math.hypot(p.x - x, p.z - z) < 0.01).map(p => p.y);
  expect(new Set(heights).size).toBeGreaterThan(35);
  expect(moveOnCampus({ x: x - 3, z }, 3, 0).x).toBeLessThan(x - 1);
  for (let x = -183.82; x < -179; x += 0.2) expect(pavementHeightAt(x, 588)).toBeCloseTo(0.042);
  expect(all.some(p => p.z > 609 && p.z < 611 && p.b - p.r > 80 && p.y > 1.4)).toBe(true);
});

it("distinguishes the Science 1 blue end bay and red disc from the greenhouse arrow", () => {
  const all = vertices(drawEastParking, drawPracticeGreenhouseLandscape);
  const blue = all.filter(p => p.x > -85 && p.x < -77 && p.z > 615 && p.z < 625 && p.b - p.r > 75);
  expect(blue.some(p => p.y < 0.1)).toBe(true);
  expect(blue.some(p => p.y > 1.4)).toBe(true);
  expect(all.some(p => p.x > -78 && p.x < -75 && p.z > 629 && p.z < 631 && p.r - p.g > 90)).toBe(true);
  const yellow = all.filter(p => p.x > -80 && p.x < -72 && p.z > 629 && p.z < 635 && p.r - p.b > 105);
  expect(yellow.length).toBeGreaterThan(40);
  for (const { x, z } of yellow) {
    expect((x + 76) * Math.cos(0.99) - (z - 634) * Math.sin(0.99)).toBeGreaterThan(0.9);
  }
  expect(northCourtKerbHeight(-76.63, 630.72)).toBeCloseTo(0.13);
});

it("stops the Eden diagonal before the parking row and turns across the church spur", () => {
  const all = vertices(drawWestGround, drawWestComplexEntrances, drawSamuelRearRamp);
  const band = all.filter(p => p.x < -375 && p.z > 524 && p.z < 527 && p.r - p.b > 105);
  expect(band.length).toBeGreaterThan(20);
  for (const { x, z } of band) {
    expect(x).toBeGreaterThan(edenCurbX(z));
    expect(x).toBeLessThan(edenParkingX(z));
  }
  const bend = all.filter(p => p.z > 547 && p.z < 555 && p.r > 210 && p.b > 185);
  expect(bend.some(p => p.x < -387)).toBe(true);
  expect(bend.some(p => p.x > -378)).toBe(true);
  const { x, z } = hallForestEdge;
  expect(pavementHeightAt(x, z)).toBeCloseTo(0.052);
  expect(all.some(p => Math.hypot(p.x - x, p.z - z) < 0.17 && p.r - p.b > 105)).toBe(true);
  expect(pavementHeightAt(-366.8, 554.51)).toBeCloseTo(0.047);
  expect(pavementHeightAt(-366.8, 551)).toBe(0);
});

it("blocks the dining lane trunk while leaving the painted grid open on the forecourt side", () => {
  const grid = vertices(drawWestParking).filter(p => p.x > -343.5 && p.x < -342.3 &&
    p.z > 591.5 && p.z < 595.6 && p.r > 215);
  expect(grid.length).toBeGreaterThan(50);
  expect(moveOnCampus({ x: -343.58, z: 593 }, 0, -3).z).toBeGreaterThan(591.9);
  for (const z of [592.1, 593.4, 594.7]) {
    expect(moveOnCampus({ x: -346, z }, 6, 0).x).toBeCloseTo(-340);
  }
});

it("staggers both banks of west wing glazing and keeps the greenhouse light apart from the bend", () => {
  const wing = vertices(drawAuditoriumBuilding).filter(p => p.b > p.r + 25 && p.x < -175 && p.z < 588);
  for (const y of [1.26, 2.26, 3.72, 4.72]) expect(wing.some(p => Math.abs(p.y - y) < 0.01)).toBe(true);
  const grounds = vertices(drawPracticeGreenhouseLandscape, drawScienceOneBendLandscape);
  expect(grounds.some(p => Math.hypot(p.x + 49.52, p.z - 652.97) < 0.42 && p.y > 4)).toBe(true);
  const hedge = grounds.filter(p => p.y > 0.8 && p.y < 0.94 && p.g > p.r + 25 && p.z > 649);
  expect(hedge.some(p => p.x < -29)).toBe(true);
  expect(hedge.some(p => p.x > -14)).toBe(true);
});

it("reserves Eden's central entrance strip for the atrium and two wide upper windows", () => {
  const dorm = vertices(mesh => {
    mesh.batch("solid", edenBuilding.points[0]);
    drawSupplementBuilding(mesh, { ...edenBuilding, name: "에덴관" });
  });
  const center = dorm.filter(p => Math.hypot(p.x + 406.14, p.z - 511.025) < 3.3);
  expect(center.some(p => p.b > p.r + 20 && p.y < 12)).toBe(false);
  expect(new Set(center.filter(p => p.b > p.r + 20).map(p => Math.round(p.y))).size).toBe(4);
});

it("shows the same speed in opposing directions and leaves the crossing open beside the planted corner", () => {
  const signs = westGroundLabels.filter(label => label.text === "20" && label.groundAnchor?.z === 507.8);
  expect(signs).toHaveLength(2);
  expect(signs[0].right[0]).toBeCloseTo(-signs[1].right[0]);
  expect(signs[0].center[2]).toBeGreaterThan(507.8);
  expect(signs[1].center[2]).toBeLessThan(507.8);
  const verge = vertices(drawWestGround);
  expect(verge.some(p => p.z > 493 && p.z < 510 && p.x > -374 && p.g > p.r && p.y > 6)).toBe(true);
  expect(verge.some(p => Math.hypot(p.x + 375.65, p.z - 521.75) < 0.5 && p.y > 2)).toBe(true);
  expect(moveOnCampus({ x: -380.1, z: 517 }, 4, 0).x).toBeCloseTo(-376.1);
  expect(verge.some(p => Math.hypot(p.x + 363.03, p.z - 571.31) < 1 && p.y > 4.4)).toBe(true);
});

it("faces the Rodem B projecting upper window out towards the lane", () => {
  const [, north, south] = rodemB.points;
  const dx = north.x - south.x, dz = north.z - south.z;
  const outside = vertices(mesh => mesh.batch("solid"), drawRodemNorthBuilding).filter(p =>
    ((p.x - south.x) * dz - (p.z - south.z) * dx) / Math.hypot(dx, dz) > 0.8 && p.b > p.r + 10);
  expect(outside.length).toBeGreaterThan(0);
  expect(outside.every(p => p.y > 4 && p.y < 6)).toBe(true);
});

it("keeps the low green roof beside the hall separate from both curved two-tier windows", () => {
  const hall = vertices(drawWestMemorialExterior);
  expect(hall.some(p => p.x < -392 && p.z < 564 && p.g > p.r + 35 && p.y > 2)).toBe(true);
  for (const z of [558, 576]) {
    const glass = hall.filter(p => Math.abs(p.z - z) < 3 && p.b > p.r + 20 && p.b > p.g);
    expect(glass.some(p => Math.abs(p.y - 3.45) < 0.01)).toBe(true);
    expect(glass.some(p => Math.abs(p.y - 1.39) < 0.01)).toBe(true);
  }
});

it("mirrors the two lobby windows and separates the four corner lights by floor", () => {
  for (const id of [penielBuildingId, salemBuildingId]) {
    const { points } = buildings.find(b => b.id === id)!;
    const [a, bend, b] = id === penielBuildingId ? [points[0], points[1], points[2]] : [points[1], points[2], points[3]];
    const dorm = vertices(mesh => drawWestDormExterior(mesh, points, id));
    const lobby = dorm.filter(p => Math.abs(p.y - 0.33) < 0.01 && p.b - p.r > 20);
    expect(lobby.some(p => Math.hypot(p.x - a.x, p.z - a.z) < 1)).toBe(true);
    expect(lobby.every(p => distanceToEdge(p, a, bend) < 0.1)).toBe(true);
    const corner = dorm.filter(p => p.b - p.r > 35 && distanceToEdge(p, bend, b) < 0.1 &&
      Math.hypot(p.x - bend.x, p.z - bend.z) < 3 && p.y > 6.55);
    expect(new Set(corner.map(p => Math.round(p.y * 100))).size).toBe(8);
  }
});

it("keeps the church east clerestory above the lower hall and below the brick fascia", () => {
  const east = vertices(drawWestMemorialExterior).filter(p => p.x > -406 && p.x < -400 &&
    p.z > 584 && p.z < 594 && p.b - p.r > 50 && p.y > 5);
  expect(Math.min(...east.map(p => p.y))).toBeCloseTo(6.25);
  expect(Math.max(...east.map(p => p.y))).toBeCloseTo(8.94);
});

it("continues asphalt from the hall bend round the curved wall and under the green roof", () => {
  for (const [x, z] of [[-387, 553], [-390, 554], [-394, 556.5], [-398, 559.5]]) {
    expect(pavementHeightAt(x, z)).toBeCloseTo(0.041, 4);
  }
  const start = { x: -387, z: 550 };
  const end = moveOnCampus(start, 0, 4);
  expect(end.z).toBeCloseTo(554);
  expect(moveOnCampus(end, 0, -4).z).toBeCloseTo(start.z);
});

it("retains the Eden and Zion crossings between the trimmed planting strips", () => {
  const eden = vertices(drawEdenEntrance).filter(p => p.x > -390 && p.x < -386 &&
    p.z > 518 && p.y > 1.8 && p.g > p.r + 20);
  for (const [x, z] of [[-388.33, 528.2], [-389.20, 535.39]]) {
    expect(eden.some(p => Math.hypot(p.x - x, p.z - z) < 0.05)).toBe(true);
  }
  const lg06 = {x: -384.54, z: 530.69};
  expect(edenCurbX(lg06.z)).toBeCloseTo(-387.04, 2);
  expect(edenParkingX(lg06.z)).toBeCloseTo(-383.56, 2);
  const end = moveOnCampus({x: -383.65, z: 523.4}, -0.89, 7.29);
  expect(Math.hypot(end.x - lg06.x, end.z - lg06.z)).toBeLessThan(0.01);
  const zion = vertices(drawZionWestEntrance).filter(p => p.g > p.r + 20 && p.y > 0.25);
  expect(zion.length).toBeGreaterThan(50);
  for (const p of zion) {
    expect(p.x).toBeGreaterThan(-318.25);
    expect(p.x).toBeLessThan(-317.81);
    expect(p.z).toBeGreaterThan(607.98);
    expect(p.z).toBeLessThan(619.08);
  }
});

it("puts the Music plaque on the paired-window face and meets both sides of the parking island", () => {
  const [a, b] = [musicBuilding.points[14], musicBuilding.points[13]];
  const blue = vertices(drawMusicParkingLandscape).filter(p => p.b - p.r > 70);
  expect(blue.length).toBeGreaterThan(0);
  for (const p of blue) expect(distanceToEdge(p, a, b)).toBeCloseTo(0.16, 3);
  expect(pavementHeightAt(-236, 605.3)).toBeCloseTo(0.031, 4);
  expect(pavementHeightAt(-236, 599)).toBeCloseTo(0.036, 4);
});

it("separates both Theology parking banks from the full-width service aisle through the bend", () => {
  const { points, width } = roads.find(road => road.id === 968368461)!;
  const markings = vertices(drawEastParking).filter(p =>
    p.x > -228 && p.x < -170 && p.z > 380 && p.z < 407 && p.r > 190);
  expect(markings.some(p => p.z < 386)).toBe(true);
  expect(markings.some(p => p.z > 401)).toBe(true);
  for (const p of markings) {
    const distance = Math.min(...points.slice(1).map((b, i) => distanceToEdge(p, points[i], b)));
    expect(distance).toBeGreaterThan(width / 2);
  }
});

it("shows separate upper and lower sashes on the Music rear core and a glazed front tower", () => {
  const all = vertices(drawMusicEntrance);
  const ground = terrainHeight(-241, 565);
  const [a, b] = [musicBuilding.points[14], musicBuilding.points[13]];
  const rear = all.filter(p => distanceToEdge(p, a, b) < 0.24 && p.b > p.r + 20);
  const front = all.filter(p => p.z < 565 && p.g > p.r + 35 && p.b > p.r + 35);
  for (const h of [4.5, 8.6]) expect(rear.some(p => Math.abs(p.y - ground - h) < 0.06)).toBe(true);
  expect(rear.some(p => p.y - ground < 4)).toBe(false);
  expect(front.some(p => p.y - ground > 14)).toBe(true);
});

it("keeps the numbered Smith surround below its green gable", () => {
  const label = academicEntranceLabels.find(l => l.text.includes("스미스관"));
  expect(label?.text).toBe("3 스미스관");
  const { origin } = academicEntrances.smith.site;
  const base = terrainHeight(origin.x, origin.z);
  expect(vertices(drawAcademicEntrances).some(p =>
    Math.hypot(p.x - origin.x, p.z - origin.z) < 1 && p.y > base + 5 && p.g > p.r + 20)).toBe(true);
});

it("orients both white markings from Theology toward the first roundabout", () => {
  const markings = vertices(drawAvenue).filter(p => p.r > 190 && p.g > 190 && p.b > 185);
  for (const [x, z, dx, dz] of [[-214.2, 409.86, 0.91, 0.42], [-171.6, 397.95, 0.89, -0.46]]) {
    const arrow = markings.filter(p => Math.hypot(p.x - x, p.z - z) < 1.7);
    const head = arrow.filter(p => Math.abs((p.x - x) * dz - (p.z - z) * dx) < 0.025);
    expect(head.length).toBeGreaterThan(0);
    expect(head.every(p => (p.x - x) * dx + (p.z - z) * dz > 1.4)).toBe(true);
  }
});
