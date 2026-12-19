import { roads, type WorldPoint } from "./campusWorld";
import { distanceToEdge, insideRing } from "./groundMovement";
import { northApronColor, northApronFinish, paulNorthFrame } from "./paulNorthEntrance";
import { pavingAlong } from "./pavementFinish";
import { rotaryLaneHeight } from "./scienceTwoRotary";
import type { Vertex, WorldMesh } from "./worldMesh";

const roadHeight = 0.023, eastHeight = 0.055, courtHeight = 0.058;
const curbHeight = 0.132;

// The northeast corner in June 2026 roadview meets the asphalt between Paul
// and the library. The first section shares the end of the east footway.
const turnSections = [
  [{ x: -2.90, z: 482.00 }, { x: 0.70, z: 482.20 }],
  [{ x: -3.70, z: 486.50 }, { x: 1.05, z: 486.78 }],
  [{ x: -4.42, z: 491.38 }, { x: 0.13, z: 492.27 }],
  [{ x: -6.44, z: 497.72 }, { x: -0.61, z: 499.26 }],
] as const;
const turn = [...turnSections.map(section => section[0]), ...turnSections.map(section => section[1]).reverse()];
const turnHeight = (z: number) => eastHeight + (roadHeight - eastHeight) * Math.max(0, Math.min(1, (z - 486.50) / 10.70));

function point(u: number, v: number): WorldPoint {
  const [x, , z] = paulNorthFrame(u, 0, v);
  return { x, z };
}

const rectangle = (left: number, right: number, front: number, back: number) =>
  [point(left, front), point(left, back), point(right, back), point(right, front)];

// The roadview shows gray paving connecting the asphalt to the hall entry.
// Keep the red pavers in the school VR on the library side of the lane.
const court = rectangle(-2.65, 2.65, -10.13, -5.40);
const westShoulder = rectangle(2.65, 31.5, -10.13, -8.45);
const libraryApproach = rectangle(-2.65, 2.65, -28.12, -15.62);
const asphaltCourt = rectangle(-38.2, 31.5, -15.62, -10.13);
const lane = roads.find(road => road.id === 1554023376)!;
const asphaltOrigin = lane.points[0];
const laneJoin = [...turnSections[turnSections.length - 1], point(-29, -15.62), point(-29, -10.13)];
const shoulder = [point(-29.05, -7.83), point(-28.0, -10.42), point(-2.65, -10.20),
  point(-2.65, -8.45), point(-24.30, -8.45), point(-26.35, -6.91)];
const curbBed = [point(-27.89, -4.02), point(-26.35, -6.91), point(-24.30, -8.45),
  point(-3.10, -8.45), point(-3.10, -5.62), point(-12.50, -4.0), point(-26.55, -0.23)];

export function paulNorthPathHeight(x: number, z: number) {
  if (x < -78 || x > 21 || z < 475 || z > 513) return 0;
  if (insideRing(x, z, turn)) return turnHeight(z);
  if (insideRing(x, z, court) || insideRing(x, z, westShoulder) || insideRing(x, z, libraryApproach)) return courtHeight;
  if (insideRing(x, z, curbBed)) return curbHeight;
  if (insideRing(x, z, asphaltCourt) || insideRing(x, z, laneJoin) || insideRing(x, z, shoulder)) return roadHeight;
  // The rendered road continues beyond the apron, including the bend east
  // of the kerb. Use its actual width rather than dropping to turf at each end.
  if (!lane.points.some((p, i) => i > 0 && distanceToEdge({ x, z }, lane.points[i - 1], p) <= lane.width / 2)) return 0;
  // The rotary asphalt covers the eastern end of R37.
  return x > 0 ? Math.max(roadHeight, rotaryLaneHeight(x, z)) : roadHeight;
}

export function drawPaulNorthPath(mesh: WorldMesh) {
  mesh.batch("ground");
  const vertex = ({ x, z }: WorldPoint, y: number): Vertex => [x, y, z];
  mesh.withPaving(pavingAlong("slab", turnSections[0][0], turnSections[3][0]), () => {
    for (let i = 1; i < turnSections.length; i++) {
      const [a, b] = turnSections[i - 1], [c, d] = turnSections[i];
      mesh.quad(vertex(a, turnHeight(a.z)), vertex(c, turnHeight(c.z)),
        vertex(d, turnHeight(d.z)), vertex(b, turnHeight(b.z)), i === 1 ? 0xb7b8ad : 0xaeada4);
    }
  });
  mesh.withPaving(pavingAlong("asphalt", asphaltOrigin), () => {
    mesh.floor(asphaltCourt, roadHeight, 0x707574);
    mesh.floor(shoulder, roadHeight, 0x707574);
    mesh.floor(laneJoin, roadHeight, 0x707574);
  });
  mesh.withPaving(northApronFinish, () => {
    mesh.floor(court, courtHeight, northApronColor);
    mesh.floor(westShoulder, courtHeight, northApronColor);
  });
  // In the east oblique view the grate interrupts a pale concrete
  // channel along the kerb. End it before the entrance apron.
  mesh.withPaving(pavingAlong("concrete", point(-24.30, -8.45), point(-3.10, -8.45)), () => {
    mesh.floor(rectangle(-24.30, -3.79, -8.89, -8.45), roadHeight + 0.002, 0xa5a39a);
    mesh.floor(rectangle(-3.16, -3.10, -8.89, -8.45), roadHeight + 0.002, 0xa5a39a);
  });
  mesh.floor(rectangle(-3.79, -3.16, -8.89, -8.46), roadHeight + 0.004, 0xb1b2a8);
  for (let i = 0; i < 6; i++) {
    const u = -3.74 + i * 0.094;
    mesh.floor(rectangle(u, u + 0.061, -8.85, -8.5), roadHeight + 0.006, 0x494e4e);
  }
  // VR 36 shows paired, alternating blocks and a darker outer course.
  // Share one pattern origin across the three strips at the same level.
  mesh.withPaving(pavingAlong("interlockingBlock", libraryApproach[0], libraryApproach[1]), () => {
    mesh.floor(rectangle(-2.45, 2.45, -28.12, -15.75), courtHeight, 0xb37c69);
    for (const u of [-2.65, 2.45])
      mesh.floor(rectangle(u, u + 0.20, -28.12, -15.75), courtHeight, 0x936e5e);
  });
  mesh.withPaving(pavingAlong("slab", point(0, -15.62), point(2.65, -15.62)), () =>
    mesh.floor(rectangle(-2.65, 2.65, -15.75, -15.62), courtHeight, 0xc1bab0));

  mesh.batch("solid", curbBed[0]);
  mesh.floor(curbBed, curbHeight, 0x8aa458);
  for (const [i, a] of curbBed.entries()) {
    const b = curbBed[(i + 1) % curbBed.length];
    const width = 0.13, length = Math.hypot(b.x - a.x, b.z - a.z);
    const crown = ({ x, z }: WorldPoint) => ({ x: x - (b.z - a.z) * width / length, z: z + (b.x - a.x) * width / length });
    mesh.quad(vertex(a, roadHeight), vertex(a, curbHeight), vertex(b, curbHeight), vertex(b, roadHeight), 0x93988e);
    mesh.withPaving(pavingAlong("slab", a, b), () =>
      mesh.quad(vertex(a, curbHeight + 0.002), vertex(b, curbHeight + 0.002),
        vertex(crown(b), curbHeight + 0.002), vertex(crown(a), curbHeight + 0.002), 0xc5c5ba));
  }
}
