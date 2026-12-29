import { expect, it } from "vitest";
import * as campus from "./campusWorld";
import { createGroundMovement, insideRing } from "./groundMovement";
import { moveOnCampus } from "./campusGround";
import { nearbyDestination } from "./walkControls";
import { buildings as mapPins } from "../data/buildings.json";
import { walkFromBuilding } from "./stops";
import { eastGateRoadFrame } from "./eastGate";
import { centennialEntrance } from "./centennialEntrance";
import { centennialNorthEntrance } from "./centennialNorthEntrance";
import { libraryEntrance } from "./libraryEntrance";
import { practiceEntranceApproach, practiceOtherApproaches } from "./practiceEntrance";
import { walkingGroundHeight } from "./walkSurface";
import { auditoriumEntrance } from "./auditoriumEntrance";
import { auditoriumWestEntrance } from "./auditoriumWestEntrance";
import { zionEntrance } from "./zionEntrance";
import { zionWestEntrance } from "./zionWestEntrance";
import { musicEntrance, musicRearEntrance } from "./musicEntrance";
import { multiHallEntrance, churchEntrance, churchEastEntrance, churchForecourtApproach } from "./westComplexEntrances";
import { residenceDiningEntrance } from "./residenceDiningEntrance";
import { edenEntrance } from "./edenEntrance";
import { salemEntrance, salemLaneApproach } from "./salemEntrance";
import { penielEntrance, penielNorthApproach, penielRampApproach } from "./penielEntrance";
import { academicEntrances, theologyRampApproach } from "./academicEntrances";
import { samuelRearRamp } from "./samuelRearRamp";
import { theologyBasementEntrance, theologyBasementOpening } from "./theologyBasementEntrance";
import { studentStoreEntrance } from "./studentStoreEntrance";
import { internationalEntrance } from "./internationalEntrance";
import { danielParkingEntrance } from "./danielParkingEntrance";
import { danielMainEntrance } from "./danielMainEntrance";
import { complexSunkenEntrance } from "./complexSunkenEntrance";
import { museumEntrance } from "./museumEntrance";
import { paulNorthEntrance } from "./paulNorthEntrance";
import { paulPlazaFrame } from "./paulPlazaFront";
import { scienceThreeEntrance, scienceThreeUpperStair } from "./scienceThreeEntrance";
import { designEntrance, designSouthEntrance } from "./designEntrance";
import { animalLabEntrance } from "./animalLabEntrance";
import { rodemEntrance } from "./rodemEntrance";
import { sayEntrance } from "./sayEntrance";
import { newStartEntrance } from "./newStartEntrance";
import { counselingEntrance } from "./counselingEntrance";
import { childcareArumEntrance, childcareDaeumEntrance } from "./childcareEntrances";
import { foodLabFrontage, foodLabFootprints } from "./foodLabFrontage";
import { kindergartenEntrance, kindergartenRampApproaches, lifelongEntrance } from "./educationEntrances";
import { esraEastEntrance, esraEntrance, esraRampApproach } from "./esraEntrance";
import { scienceOneCourtyardEntrance, scienceOneEntrance } from "./scienceOneEntrance";
import { scienceTwoEntrance, scienceTwoWestEntrance } from "./scienceTwoEntrance";
import { scienceTwoAnnexEntrance } from "./scienceTwoAnnex";
import { scienceTwoLanePosts } from "./scienceTwoSchoolRoad";
import { artDesignEastEntrance, artDesignEntrance, artDesignWestEntrance, greenhouseEntrance, sportsEntrance, sportsRampApproach } from "./surveyedEntrances";
import { futsalEntrance } from "./futsalEntrance";

const localWindowsLongWalkTimeout = process.platform === "win32" && !process.env.CI ? 15_000 : undefined;

const entranceApproaches = [
  ["hall", centennialEntrance.approach],
  ["library", libraryEntrance.approach],
  ["practice", practiceEntranceApproach],
  ["auditorium", auditoriumEntrance.approach],
  ["zion", zionEntrance.approach],
] as const;

const otherEntranceApproaches = [
  // Begin outside the banners and follow the inbound lane to the gate.
  ["eastGate", [-18, -10, -4].map(v => {
    const [x, , z] = eastGateRoadFrame(-1.4, 0, v);
    return { x, z };
  })],
  ["hallNorth", centennialNorthEntrance.approach],
  ["sports", sportsEntrance.approach],
  ["greenhouse", greenhouseEntrance.approach],
  ["artDesign", artDesignEntrance.approach],
  ["artDesignEast", artDesignEastEntrance.approach],
  ["artDesignWest", artDesignWestEntrance.approach],
  ["auditoriumWest", auditoriumWestEntrance.approach],
  ["zionWest", zionWestEntrance.approach],
  ["music", musicEntrance.approach],
  ["musicRear", musicRearEntrance.approach],
  ["multiHall", multiHallEntrance.approach],
  ["church", churchEntrance.approach],
  ["churchEast", churchEastEntrance.approach],
  ["dining", residenceDiningEntrance.approach],
  ["eden", edenEntrance.approach],
  ["salem", salemEntrance.approach],
  ["peniel", penielEntrance.approach],
  ["theology", academicEntrances.theology.approach],
  ["theologyBasement", theologyBasementEntrance.approach],
  ["smith", academicEntrances.smith.approach],
  ["samuel", academicEntrances.samuel.approach],
  ["samuelRamp", samuelRearRamp.approach],
  ["student", academicEntrances.student.approach],
  ["studentStore", studentStoreEntrance.approach],
  ["studentLounge", academicEntrances.studentLounge.approach],
  ["practiceSouth", practiceOtherApproaches.south],
  ["practiceNorth", practiceOtherApproaches.north],
  ["international", internationalEntrance.approach],
  ["danielParking", danielParkingEntrance.approach],
  ["danielMain", danielMainEntrance.approach],
  ["complexSunken", complexSunkenEntrance.approach],
  ["museum", museumEntrance.approach],
  ["paulNorth", paulNorthEntrance.approach],
  ["scienceThree", scienceThreeEntrance.approach],
  ["scienceThreeUpper", scienceThreeUpperStair.approach],
  ["designEast", designEntrance.approach],
  ["designSouth", designSouthEntrance.approach],
  ["animalLab", animalLabEntrance.approach],
  ["rodem", rodemEntrance.approach],
  ["say", sayEntrance.approach],
  ["newStart", newStartEntrance.approach],
  ["counseling", counselingEntrance.approach],
  ["childcareArum", childcareArumEntrance.approach],
  ["childcareDaeum", childcareDaeumEntrance.approach],
  ["lifelong", lifelongEntrance.approach],
  ["kindergarten", kindergartenEntrance.approach],
  ["esra", esraEntrance.approach],
  ["esraEast", esraEastEntrance.approach],
  ["scienceOne", scienceOneEntrance.approach],
  ["scienceOneCourtyard", scienceOneCourtyardEntrance.approach],
  ["scienceTwo", scienceTwoEntrance.approach],
  ["scienceTwoWest", scienceTwoWestEntrance.approach],
  ["scienceTwoAnnex", scienceTwoAnnexEntrance.approach],
] as const;

it("walks from the west forecourt to the low dining entrance and back without using the main stairs", () => {
  const { site, start, door, landing } = academicEntrances.studentLounge;
  const reached = moveOnCampus(start, door.x - start.x, door.z - start.z);
  expect(reached).toEqual({ x: expect.closeTo(door.x), z: expect.closeTo(door.z) });
  expect(walkingGroundHeight(reached.x, reached.z)).toBeCloseTo(landing);
  expect(walkingGroundHeight(academicEntrances.student.door.x, academicEntrances.student.door.z)).toBeGreaterThan(1);
  const blocked = moveOnCampus(reached, 3 * Math.sin(site.yaw), 3 * Math.cos(site.yaw));
  expect(Math.hypot(blocked.x - reached.x, blocked.z - reached.z)).toBeLessThan(0.25);
  expect(moveOnCampus(blocked, start.x - blocked.x, start.z - blocked.z))
    .toEqual({ x: expect.closeTo(start.x), z: expect.closeTo(start.z) });
});

it("joins the theology ramp to the main door and the separate sunken stair to the lower door", () => {
  for (const [approach, endHeight] of [
    [theologyRampApproach, 0.52],
    [theologyBasementEntrance.approach, -3.335],
  ] as const) {
    const route = [...approach, ...approach.slice(0, -1).reverse()];
    let at = route[0];
    for (const target of route.slice(1)) {
      at = moveOnCampus(at, target.x - at.x, target.z - at.z);
      expect(Math.hypot(target.x - at.x, target.z - at.z), JSON.stringify(target)).toBeLessThan(0.05);
    }
    const end = approach.at(-1)!;
    expect(walkingGroundHeight(end.x, end.z)).toBeCloseTo(endHeight);
  }
  const basement = theologyBasementEntrance.door;
  expect(insideRing(basement.x, basement.z, theologyBasementOpening)).toBe(true);
});

it("keeps the theology road below its curb and the Smith block walk continuous at the curve", () => {
  const { theology, smith } = academicEntrances;
  const street = theology.site.point(0, -16), sidewalk = theology.site.point(0, -12.7);
  expect(walkingGroundHeight(street.x, street.z)).toBeCloseTo(0);
  expect(walkingGroundHeight(sidewalk.x, sidewalk.z)).toBeCloseTo(0.10);
  expect(moveOnCampus(street, sidewalk.x - street.x, sidewalk.z - street.z))
    .toEqual({ x: expect.closeTo(sidewalk.x), z: expect.closeTo(sidewalk.z) });

  const frontWalk = smith.site.point(4.9, -3.41);
  expect(walkingGroundHeight(frontWalk.x, frontWalk.z)).toBeCloseTo(0.046);
  expect(walkingGroundHeight(smith.door.x, smith.door.z)).toBeCloseTo(0.11);
});

it("steps onto the north annex landing and stops at both glazed doors", () => {
  const { approach, door, doorYaw } = scienceTwoAnnexEntrance;
  const road = approach[3];
  const rise = walkingGroundHeight(door.x, door.z) - walkingGroundHeight(road.x, road.z);
  expect(rise).toBeCloseTo(0.153, 2);
  for (const offset of [-1.43, 1.43]) {
    const dx = Math.cos(doorYaw) * offset, dz = -Math.sin(doorYaw) * offset;
    const from = { x: road.x + dx, z: road.z + dz };
    const target = { x: door.x + dx, z: door.z + dz };
    const reached = moveOnCampus(from, target.x - from.x, target.z - from.z);
    expect(Math.hypot(reached.x - target.x, reached.z - target.z)).toBeLessThan(0.05);
    expect(walkingGroundHeight(reached.x, reached.z)).toBeCloseTo(walkingGroundHeight(door.x, door.z));
    const blocked = moveOnCampus(reached, 2 * Math.sin(doorYaw), 2 * Math.cos(doorYaw));
    expect(Math.hypot(blocked.x - reached.x, blocked.z - reached.z)).toBeLessThan(0.16);
  }
});

const bounds = { minX: -25, minZ: -25, maxX: 25, maxZ: 25 };
const boundary = [{ x: -25, z: -25 }, { x: 25, z: -25 }, { x: 25, z: -9 }, { x: -9, z: 25 }, { x: -25, z: 25 }];

it("stops at thin buildings and trunks even on a long step", () => {
  const points = [{ x: 2, z: -4 }, { x: 2.1, z: -4 }, { x: 2.1, z: 4 }, { x: 2, z: 4 }];
  const move = createGroundMovement(bounds, boundary, [{ points }], [{ x: 0, z: 3, radius: 0.5 }]);
  const wall = move({ x: 0, z: 0 }, 15, 0);
  expect(wall.x).toBeGreaterThan(1.4);
  expect(wall.x).toBeLessThanOrEqual(1.65);
  const tree = move({ x: 0, z: 0 }, 0, 12);
  expect(tree.z).toBeGreaterThan(1.9);
  expect(tree.z).toBeLessThanOrEqual(2.15);
});

it("slides along diagonal walls and stays inside the campus polygon", () => {
  const points = [{ x: 0, z: 0 }, { x: 8, z: 8 }, { x: 0, z: 16 }, { x: -8, z: 8 }];
  const move = createGroundMovement(bounds, boundary, [{ points }], []);
  const slide = move({ x: 0, z: -2 }, 4, 8);
  expect(slide.x).toBeGreaterThan(4);
  expect(slide.z).toBeGreaterThan(2);
  expect(slide.x - slide.z).toBeGreaterThanOrEqual(0.35 * Math.SQRT2);
  const edge = move({ x: 12, z: -5 }, 12, 12);
  expect(edge.x + edge.z).toBeLessThan(16);
  expect(edge.x).toBeGreaterThan(12);
});

it("climbs individual step risers and blocks the sides of tall landings", () => {
  const height = (x: number, z: number) => Math.abs(x) < 2 ? 0.15 * Math.max(0, Math.min(5, Math.floor(z / 0.45))) : 0;
  const move = createGroundMovement(bounds, boundary, [], [],
    (x, z, nextX, nextZ) => Math.abs(height(x, z) - height(nextX, nextZ)) <= 0.27);
  expect(move({ x: 0, z: 0 }, 0, 3)).toEqual({ x: 0, z: expect.closeTo(3) });
  expect(move({ x: 3, z: 3 }, -2, 0).x).toBeGreaterThanOrEqual(2);
  expect(move({ x: 1, z: 3 }, 2, 0).x).toBeLessThan(2);
});

it("reaches both landmark approaches along the actual avenue, roundabout and crossing", () => {
  const road = (id: number) => campus.roads.find(way => way.id === id)!.points;
  const avenue = [...road(1485896224), ...road(1485896230)];
  const entry = avenue[avenue.length - 1];
  const circle = road(968368455);
  const junction = circle.findIndex(p => p.x === entry.x && p.z === entry.z);
  expect(junction).toBeGreaterThanOrEqual(0);
  const approach = road(968368470);
  const crossing = road(1483392086);
  const stops = [...avenue, ...circle.slice(junction), ...approach, { x: -164, z: 468 },
    approach[approach.length - 1], crossing[crossing.length - 1], crossing[2]];
  let position: campus.WorldPoint = campus.entranceView;
  for (const stop of stops) {
    position = moveOnCampus(position, stop.x - position.x, stop.z - position.z);
    expect(Math.hypot(position.x - stop.x, position.z - stop.z)).toBeLessThan(0.05);
  }
});

it("can walk straight through the gate from the opening camera angle", () => {
  const { x, z, yaw } = campus.entranceView;
  const dx = Math.sin(yaw) * 46, dz = Math.cos(yaw) * 46;
  const walked = moveOnCampus({ x, z }, dx, dz);
  expect(walked.x).toBeCloseTo(x + dx, 2);
  expect(walked.z).toBeCloseTo(z + dz, 2);
});

it("walks from the library to the practice entrance and back around the campus loop to the east gate", () => {
  const road = (id: number) => campus.roads.find(way => way.id === id)!.points;
  const loop = road(968368474), parkingJunction = road(968368443)[0];
  const junction = loop.findIndex(p => p.x === parkingJunction.x && p.z === parkingJunction.z);
  const outbound = [[-3, 40], [-2.4, 32], [-2.4, 14], [-2.4, 3]].map(([u, v]) => {
    // The split lanes bend around the staffed island on the approach to Byeollae.
    const [x, , z] = eastGateRoadFrame(u, 0, v);
    return { x, z };
  });
  const destinations = [...road(1483392076).slice(0, 3).reverse(), ...road(968368473).slice(9, 16).reverse(),
    ...road(968368460).slice().reverse(), ...loop.slice(junction - 1, junction + 1), { x: -200.6, z: 636.5 },
    ...loop.slice(0, junction + 1).reverse(), ...road(968368456).slice(6, 14).reverse(),
    // Stay in the eastbound lane alongside the school-zone centreline posts.
    { x: 44.7, z: 525.7 }, { x: 64.7, z: 539.1 }, { x: 77, z: 546.8 }, { x: 91, z: 554.4 },
    ...outbound, campus.landmarks.eastGate];
  expect(junction).toBeGreaterThan(0);
  let position = road(1483392076)[2];
  for (const stop of destinations) {
    position = moveOnCampus(position, stop.x - position.x, stop.z - position.z);
    expect(Math.hypot(position.x - stop.x, position.z - stop.z), JSON.stringify(stop)).toBeLessThan(0.05);
  }
}, localWindowsLongWalkTimeout);

it("walks over the school-zone speed humps and leaves both crossings and the side lane open", () => {
  expect(walkingGroundHeight(46.6, 526.8)).toBeCloseTo(0.038);
  for (const [x, z, rise] of [[69.8, 546.3, 0.075], [74.6, 545.5, 0.075],
    [87, 556.8, 0.088], [93.1, 557.1, 0.088]]) {
    const dx = 0.86 * 2.2, dz = 0.51 * 2.2;
    const from = { x: x - dx, z: z - dz };
    expect(walkingGroundHeight(from.x, from.z)).toBeCloseTo(0.038);
    const crest = moveOnCampus(from, dx, dz);
    expect(Math.hypot(crest.x - x, crest.z - z)).toBeLessThan(0.05);
    expect(walkingGroundHeight(crest.x, crest.z)).toBeCloseTo(0.038 + rise);
    const exit = moveOnCampus(crest, dx, dz);
    expect(Math.hypot(exit.x - x - dx, exit.z - z - dz)).toBeLessThan(0.05);
    expect(walkingGroundHeight(exit.x, exit.z)).toBeCloseTo(0.038);
  }
  for (const [x, z, toX, toZ] of [[49.5, 535.8, 53.8, 531.3], [67.5, 539.1, 63.8, 542.8],
    [80.7, 549.0, 78.2, 556.2]]) {
    const reached = moveOnCampus({ x, z }, toX - x, toZ - z);
    expect(Math.hypot(reached.x - toX, reached.z - toZ)).toBeLessThan(0.05);
  }
  const post = scienceTwoLanePosts[3];
  const blocked = moveOnCampus({ x: post.x, z: post.z - 1.2 }, 0, 1.2);
  expect(post.z - blocked.z).toBeGreaterThan(0.35);
});

it("gives every building pin its own view and an unobstructed first three metres", () => {
  const views = new Set<string>();
  for (const pin of mapPins) {
    const id = walkFromBuilding(pin.id);
    expect(id, pin.name).toBeDefined();
    const start = campus.startingView(id);
    const { x, z, yaw, pitch } = start;
    expect([x, z, yaw, pitch].every(Number.isFinite), pin.name).toBe(true);
    // Camera direction is part of the view even with a shared approach.
    views.add([x, z, yaw].join(","));
    const dx = Math.sin(yaw) / 10, dz = Math.cos(yaw) / 10;
    let at: campus.WorldPoint = start;
    for (let i = 0; i < 30; i++) at = moveOnCampus(at, dx, dz);
    expect(Math.hypot(at.x - x - dx * 30, at.z - z - dz * 30), pin.name).toBeLessThan(0.05);
  }
  expect(views.size).toBe(mapPins.length);
});

it("faces the public path around SAY and the food lab where the door is out of sight", () => {
  for (const [id, route] of [["say", sayEntrance.approach], ["foodLab", foodLabFrontage.approach]] as const) {
    const { x, z, yaw } = campus.startingView(id);
    const ahead = route[1];
    const angle = Math.atan2(ahead.x - x, ahead.z - z) - yaw;
    expect(Math.cos(angle), id).toBeGreaterThan(Math.cos(5 * Math.PI / 180));
  }
});

it("keeps the mapped entrance or frontage in the portrait view at the start of the approach", () => {
  for (const id of ["lifelong", "greenhouse", "artDesign", "rodem", "scienceOne", "woodshop",
    "designEast", "childcareArum", "animalLab"] as const) {
    const { x, z, yaw } = campus.startingView(id);
    const target = campus.landmarks[id];
    const angle = Math.atan2(target.x - x, target.z - z) - yaw;
    // Keep a margin inside the 39 degree half-angle on a phone.
    expect(Math.cos(angle), id).toBeGreaterThan(Math.cos(30 * Math.PI / 180));
  }
});

it("only starts with a visit at the fountain overlook itself", () => {
  expect(nearbyDestination(campus.startingView())).toBeNull();
  for (const id of campus.destinations) {
    expect.soft(nearbyDestination(campus.startingView(id)), id).toBe(id === "fountain" ? id : null);
  }
});

const visitApproaches = new Map<campus.Destination, readonly campus.WorldPoint[]>([
  ...entranceApproaches, ...otherEntranceApproaches,
  ["foodLab", foodLabFrontage.approach],
  ["fountain", [{ x: -141, z: 543.3 }]],
]);
const visitGroupSize = 12;
const visitGroups = Array.from({ length: Math.ceil(campus.destinations.length / visitGroupSize) }, (_, index) => ({
  group: index + 1,
  stops: campus.destinations.slice(index * visitGroupSize, (index + 1) * visitGroupSize),
}));

it("checks every public approach once, including a return to the fountain", () => {
  expect(campus.destinations).toHaveLength(84);
  expect(new Set(campus.destinations).size).toBe(84);
  expect(visitGroups.flatMap(({ stops }) => stops)).toEqual(campus.destinations);
});

it.each(visitGroups)("enters the visit radius on each public approach in group $group", ({ stops }) => {
  for (const id of stops) {
    const goal = campus.landmarks[id];
    const radius = id === "eastGate" ? 2 : 1.8;
    expect(nearbyDestination({ ...goal, x: goal.x + radius + 0.01 }), id).toBeNull();
    expect(nearbyDestination({ ...goal, x: goal.x + radius - 0.01 }), id).toBe(id);
    const start = campus.startingView(id);
    const reached = walkThrough(start, [...(visitApproaches.get(id) ?? []), goal]);
    expect(nearbyDestination(reached), id).toBe(id);
  }
});

it.each([0.04, 0.35, 0.56, 1])("registers the east gate walking straight in %sm steps", step => {
  const start = campus.startingView("eastGate");
  let p: campus.WorldPoint = start;
  for (let d = 0; d < 28; d += step) {
    p = moveOnCampus(p, step * Math.sin(start.yaw), step * Math.cos(start.yaw));
    if (nearbyDestination(p) === "eastGate") return;
  }
  throw new Error("Missed the east gate on the inbound lane");
});

it("starts each close-up on open ground within walking distance of its stop", () => {
  for (const id of campus.destinations) {
    if (id === "foodLab" || [...entranceApproaches, ...otherEntranceApproaches].some(([place]) => place === id)) continue;
    const start = campus.startingView(id), stop = campus.landmarks[id];
    const dx = stop.x - start.x, dz = stop.z - start.z;
    expect(Math.hypot(dx, dz)).toBeLessThan(15);
    const arrival = moveOnCampus(start, dx, dz);
    expect(Math.hypot(arrival.x - stop.x, arrival.z - stop.z), id).toBeLessThan(0.05);
  }
});

function walkThrough(start: campus.WorldPoint, stops: campus.WorldPoint[]) {
  let p = start;
  for (const stop of stops) {
    p = moveOnCampus(p, stop.x - p.x, stop.z - p.z);
    expect(Math.hypot(p.x - stop.x, p.z - stop.z), JSON.stringify({ start, stop, reached: p })).toBeLessThan(0.15);
  }
  return p;
}

it.each(entranceApproaches)("walks from the %s approach to the door and gains the entrance height", (id, approach) => {
  const start = campus.startingView(id);
  const door = campus.landmarks[id];
  walkThrough(start, [...approach, door]);
  expect(walkingGroundHeight(door.x, door.z)).toBeGreaterThan(walkingGroundHeight(start.x, start.z) + 0.12);
});

it.each(otherEntranceApproaches)("walks between the campus path and the %s entrance in both directions", (id, approach) => {
  const start = campus.startingView(id);
  const door = campus.landmarks[id];
  walkThrough(start, [...approach, door]);
  walkThrough(door, [...approach].reverse().concat(start));
});

it("reaches the sports center doors along the ramp and returns to the forecourt", () => {
  walkThrough(sportsRampApproach[0], [...sportsRampApproach, sportsEntrance.door]);
  walkThrough(sportsEntrance.door, [...sportsRampApproach].reverse());
});

it("walks between the two court overlooks along the lane outside the fences", () => {
  const lane = [campus.startingView("basketball"), { x: 102.5, z: 365.1 }, { x: 114, z: 340.1 }, ...futsalEntrance.approach];
  walkThrough(campus.landmarks.basketball, lane);
  walkThrough(campus.landmarks.futsal, [...lane].reverse().concat(campus.landmarks.basketball));
});

it("walks from the sidewalk to the food lab tower and keeps the fenced area out of the route", () => {
  const { approach, start, stop } = foodLabFrontage;
  const [signFence, courtFence] = foodLabFootprints;
  walkThrough(start, approach.slice(1));
  walkThrough(stop, approach.slice(0, -1).reverse());

  for (const [origin, fence] of [[approach.at(-3)!, signFence], [stop, courtFence]] as const) {
    const target = fence.points.reduce((p, q) => ({ x: p.x + q.x / 4, z: p.z + q.z / 4 }), { x: 0, z: 0 });
    const blocked = moveOnCampus(origin, target.x - origin.x, target.z - origin.z);
    expect(insideRing(blocked.x, blocked.z, fence.points)).toBe(false);
    expect(Math.hypot(blocked.x - target.x, blocked.z - target.z)).toBeGreaterThan(0.35);
  }
});

it("connects both kindergarten ramps to the same upper landing as the curved steps", () => {
  const { start, door } = kindergartenEntrance;
  for (const approach of kindergartenRampApproaches) {
    walkThrough(start, approach.slice(1));
    walkThrough(door, approach.slice(0, -1).reverse());
    const [base, halfway, head] = approach.slice(-6);
    const y = (p: campus.WorldPoint) => walkingGroundHeight(p.x, p.z);
    expect(y(base)).toBeLessThan(y(halfway));
    expect(y(halfway)).toBeLessThan(y(head));
    expect(y(head)).toBeCloseTo(y(door), 4);
  }
});

it("joins the Ezra Hall ramp to the same landing as its front steps", () => {
  const { start, door } = esraEntrance;
  walkThrough(start, esraRampApproach);
  walkThrough(door, esraRampApproach.slice().reverse().concat(start));
  expect(walkingGroundHeight(door.x, door.z)).toBeGreaterThan(walkingGroundHeight(start.x, start.z));
});

it("connects the dining road to the two western residence entrances via the church spur", () => {
  const road = campus.roads.find(way => way.id === 968368474)!.points;
  const loop = road.filter(point => point.x < -350 && point.z >= 548.2 && point.z <= 582.6);
  const spur = churchForecourtApproach.slice(0, churchForecourtApproach.indexOf(churchEntrance.start) + 1);
  const west = walkThrough(residenceDiningEntrance.start, [...loop, ...spur, ...penielRampApproach.slice(0, 4)]);
  walkThrough(west, penielRampApproach.slice(4));
  walkThrough(west, [...penielNorthApproach].reverse().concat(salemLaneApproach));
});

it("walks continuously from the main gate past Zion Hall to the eastern lakeshore, then stops at the water", () => {
  const road = (id: number) => campus.roads.find(way => way.id === id)!.points;
  const loop = road(968368474);
  const junction = road(478968062)[0];
  const nearLake = road(478968062).findIndex(p => Math.hypot(p.x - campus.landmarks.lake.x, p.z - campus.landmarks.lake.z) < 1);
  expect(nearLake).toBeGreaterThan(1);
  const main = [...road(1485896224), ...road(1485896230)];
  const circle = road(968368455);
  const exit = circle.findIndex(p => p.x === main.at(-1)!.x && p.z === main.at(-1)!.z);
  const fromLibrary = road(1483392076).slice().reverse();
  const practice = { x: -200.6, z: 636.5 };
  const zionRoad = { x: -276, z: 604 };
  const lakeside = walkThrough(campus.entranceView, [...main, ...circle.slice(exit), ...road(968368470),
    ...fromLibrary, ...road(968368473).slice(9, 16).reverse(), ...road(968368460).slice().reverse(),
    ...loop.slice(27, 29), practice, loop[28], loop[29], zionRoad, ...loop.slice(30, loop.findIndex(p => p.x === junction.x && p.z === junction.z) + 1),
    ...road(478968062).slice(0, nearLake + 1), campus.landmarks.lake]);
  const water = campus.greenery.find(area => area.id === 381053770)!.points;
  const middle = { x: -727, z: 307 };
  expect(insideRing(middle.x, middle.z, water)).toBe(true);
  const edge = moveOnCampus(lakeside, middle.x - lakeside.x, middle.z - lakeside.z);
  expect(insideRing(edge.x, edge.z, water)).toBe(false);
  expect(Math.hypot(edge.x - lakeside.x, edge.z - lakeside.z)).toBeGreaterThan(3);
}, localWindowsLongWalkTimeout);

it("connects the library to Solomon Plaza, the fountain, the sports court and the eastern lane", () => {
  const road = (id: number) => campus.roads.find(way => way.id === id)!.points;
  const foot = road(1554023375), east = road(968368469), fork = road(1483392076);
  walkThrough(fork[2], [fork[3], foot[2], foot[1], campus.landmarks.solomon]);
  walkThrough(fork[2], [fork[1], fork[0], campus.landmarks.fountain]);
  const auditoriumLane = road(968368460);
  walkThrough(campus.landmarks.fountain, [fork[0], auditoriumLane.at(-2)!, campus.startingView("shuttle"), campus.landmarks.shuttle]);
  walkThrough(campus.landmarks.solomon, [east[1], east[2], { x: -70, z: 376 }, ...sportsEntrance.approach]);
  const entrance = road(845732268);
  walkThrough(campus.landmarks.eastGate, [entrance[2], { x: 82, z: 548 }, campus.landmarks.courtyard, { x: 70, z: 577 }]);
});

it("walks from Solomon Plaza to Paul Hall's raised west landing and stops before the projecting glass", () => {
  const front = (u: number, v: number) => {
    const [x, , z] = paulPlazaFrame(u, 0, v);
    return { x, z };
  };
  const toe = front(10.03, -2.75), landing = front(10.03, -0.59);
  const approach = [campus.landmarks.solomon, { x: -68, z: 456.5 }, toe, front(10.03, -1.57), landing];
  const start = campus.startingView("solomon");
  walkThrough(start, approach);
  walkThrough(landing, [...approach.slice(0, -1).reverse(), start]);
  expect(walkingGroundHeight(landing.x, landing.z) - walkingGroundHeight(toe.x, toe.z)).toBeCloseTo(0.544);

  const outside = front(14.2, -1.95), inside = front(14.2, 0.12);
  const stopped = moveOnCampus(outside, inside.x - outside.x, inside.z - outside.z);
  expect(Math.hypot(stopped.x - inside.x, stopped.z - inside.z)).toBeGreaterThan(1.10);
  expect(Math.hypot(stopped.x - outside.x, stopped.z - outside.z)).toBeGreaterThan(0.65);
});

it("blocks the water itself on the northern bank away from the eastern rail", () => {
  const water = campus.greenery.find(area => area.id === 381053770)!.points;
  const start = { x: -713.25, z: 340.2 };
  expect(insideRing(start.x, start.z, campus.walkableBoundary)).toBe(true);
  expect(insideRing(start.x, start.z - 10, water)).toBe(true);
  const bank = moveOnCampus(start, 0, -10);
  expect(bank.z).toBeGreaterThan(337.3);
  expect(bank.z).toBeLessThan(338);
  expect(insideRing(bank.x, bank.z, water)).toBe(false);
});

it("lets a walker pass the planted banks on either sidewalk without walking into the retaining stones", () => {
  function point(right: number, forward: number) {
    const [x, , z] = eastGateRoadFrame(right, 0, forward);
    return { x, z };
  }
  for (const side of [-1, 1]) {
    const beside = point(side * 6.5, 11.5), ahead = point(side * 6.5, 22);
    walkThrough(beside, [ahead, beside]);
    const behindStones = point(side * 11, 11.5);
    const stopped = moveOnCampus(beside, behindStones.x - beside.x, behindStones.z - beside.z);
    const travelled = Math.hypot(stopped.x - beside.x, stopped.z - beside.z);
    expect(travelled).toBeGreaterThan(0.3);
    expect(travelled).toBeLessThan(1.7);
  }
});
