import { expect, it } from "vitest";
import geography from "./campus-geometry.json";
import { moveOnCampus } from "./campusGround";
import { startingView } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { drawWestParking, facultyForecourtHeight, westParkingFootprints } from "./westParking";
import { WorldMesh } from "./worldMesh";

it("leaves the bus depot opening and central drive walkable with proper parked-vehicle collision", () => {
  const ring = geography.greenery.find(area => area.id === 968368439)!.nodes.map(([, x, z]) => ({ x, z }));
  const vehicle = westParkingFootprints[0].points;
  expect(vehicle.every(p => insideRing(p.x, p.z, ring))).toBe(true);
  const start = { x: -208.7, z: 674.1 }, open = moveOnCampus(start, 16.7, 11.5);
  expect(open.x).toBeCloseTo(-192.0);
  expect(open.z).toBeCloseTo(685.6);
  const rear = { x: (vehicle[0].x + vehicle[3].x) / 2, z: (vehicle[0].z + vehicle[3].z) / 2 };
  const front = { x: (vehicle[1].x + vehicle[2].x) / 2, z: (vehicle[1].z + vehicle[2].z) / 2 };
  const length = Math.hypot(front.x - rear.x, front.z - rear.z);
  const dx = (front.x - rear.x) / length, dz = (front.z - rear.z) / length;
  const sidewalk = { x: rear.x - dx * 2, z: rear.z - dz * 2 };
  const blocked = moveOnCampus(sidewalk, dx * 8.5, dz * 8.5);
  expect(Math.hypot(blocked.x - sidewalk.x, blocked.z - sidewalk.z)).toBeLessThan(2);
});

it("renders both paved and solid western parking details with valid coordinates", () => {
  const mesh = new WorldMesh();
  drawWestParking(mesh);
  const { positions, ranges } = mesh.finish();
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(ranges.some(range => range.layer === "ground")).toBe(true);
  expect(ranges.some(range => range.layer === "solid")).toBe(true);
});

it("keeps the western parking approaches open at the hall spur and the residence forecourt", () => {
  const paths = [
    [startingView("multiHall"), { x: -371.2, z: 569.2 }, { x: -358.4, z: 582.6 },
      { x: -363.8, z: 584.3 }, { x: -369.9, z: 584.9 }],
    [startingView("facultyHousing"), { x: -468.4, z: 417.4 }, { x: -474.2, z: 419.4 }, { x: -482.1, z: 420.4 }],
  ];
  for (const path of paths) {
    let position = path[0];
    for (const target of [...path.slice(1), ...path.slice(0, -1).reverse()]) {
      position = moveOnCampus(position, target.x - position.x, target.z - position.z);
      expect(Math.hypot(position.x - target.x, position.z - target.z)).toBeLessThan(0.05);
    }
  }
});

it("follows the western bend of the faculty forecourt without paving over the island", () => {
  expect(facultyForecourtHeight(-492,417.5)).toBeCloseTo(0.031, 3);
  expect(facultyForecourtHeight(-492,414)).toBeUndefined();
  expect(facultyForecourtHeight(-483,411)).toBeUndefined();
});
