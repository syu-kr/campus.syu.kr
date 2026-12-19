import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { paulEastDoor } from "./paulEastFacade";
import { pavingAlong } from "./pavementFinish";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

type Section = { inner: WorldPoint; outer: WorldPoint };

const paulHeight = 0.055;
const danielHeight = 0.058;
const asphaltHeight = 0.023;

// June 2026 Kakao 1212020888 and Kunwon's Daniel photo show the narrow pale
// walk turning by Paul and meeting the pink walk around Daniel's parking ramp.
const paulSections: Section[] = [
  { inner: { x: -2.62, z: 458.99 }, outer: { x: -2.09, z: 457.23 } },
  { inner: { x: 0.0, z: 460.20 }, outer: { x: 2.70, z: 459.15 } },
  { inner: { x: 1.85, z: 465.40 }, outer: { x: 5.60, z: 464.50 } },
  { inner: { x: 1.40, z: 467.55 }, outer: { x: 5.05, z: 468.10 } },
  { inner: { x: -0.12, z: 473.00 }, outer: { x: 3.35, z: 473.30 } },
  { inner: { x: -2.35, z: 479.10 }, outer: { x: 1.40, z: 479.70 } },
  { inner: { x: -2.90, z: 482.00 }, outer: { x: 0.70, z: 482.20 } },
];
const danielSections: Section[] = [
  { inner: { x: 4.35, z: 453.30 }, outer: { x: 2.05, z: 454.20 } },
  { inner: { x: 7.30, z: 457.20 }, outer: { x: 5.55, z: 458.85 } },
  { inner: { x: 12.95, z: 462.40 }, outer: { x: 11.65, z: 464.35 } },
  { inner: { x: 13.55, z: 466.25 }, outer: { x: 10.90, z: 466.25 } },
  { inner: { x: 15.60, z: 469.85 }, outer: { x: 15.00, z: 471.50 } },
];
const outline = (sections: Section[]) =>
  [...sections.map(section => section.inner), ...sections.map(section => section.outer).reverse()];
const paulPath = outline(paulSections);
const danielPath = outline(danielSections);
const danielTie = [
  { x: 2.70, z: 464.80 }, { x: 4.00, z: 466.48 },
  { x: 10.00, z: 461.25 }, { x: 8.32, z: 459.90 },
];

// The December 2021 ground-floor plan positions the door. October 2026 Naver shows
// a straight block walk across the planting to the locally lowered kerb.
const { x: doorX, z: doorZ } = paulEastDoor;
const roadJoin = { x: 36.90, z: 488.59 };
const yaw = Math.atan2(roadJoin.x - doorX, roadJoin.z - doorZ);
const atDoor = frame(doorX, doorZ, yaw);
const roadEnd = Math.hypot(roadJoin.x - doorX, roadJoin.z - doorZ);
const doorEnd = 1.04, kerbTop = roadEnd - 1.70;
const doorHalf = 1.40, roadHalf = 1.68;
export const paulEastApproach = { at: atDoor, roadRun: roadEnd };

function danielApproachHeight(z: number) {
  return danielHeight + 0.087 * Math.max(0, (z - 466.25) / 5.25);
}

function kerbHeight(v: number) {
  return paulHeight + (asphaltHeight - paulHeight) * Math.max(0, (v - kerbTop) / (roadEnd - kerbTop));
}

export function paulEastPathHeight(x: number, z: number) {
  if (x < -4 || x > 38 || z < 453 || z > 491) return 0;
  if (insideRing(x, z, danielPath)) return danielApproachHeight(z);
  if (insideRing(x, z, paulPath) || insideRing(x, z, danielTie)) return paulHeight;
  const dx = x - doorX, dz = z - doorZ;
  const u = dx * Math.cos(yaw) - dz * Math.sin(yaw), v = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const half = doorHalf + (roadHalf - doorHalf) * Math.max(0, (v - kerbTop) / (roadEnd - kerbTop));
  return v >= doorEnd && v <= roadEnd && Math.abs(u) <= half ? kerbHeight(v) : 0;
}

export function drawPaulEastPath(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("slab", paulSections[3].inner, paulSections[6].inner), () =>
    mesh.floor(paulPath, paulHeight, 0xb7b8ad));
  mesh.withPaving(pavingAlong("slab", danielTie[0], danielTie[3]), () =>
    mesh.floor(danielTie, paulHeight, 0xb7b8ad));
  const vertex = (p: WorldPoint): Vertex => [p.x, danielApproachHeight(p.z), p.z];
  mesh.withPaving(pavingAlong("brick", danielSections[0].outer, danielSections[2].outer), () => {
    for (let i = 1; i < danielSections.length; i++) {
      const a = danielSections[i - 1], b = danielSections[i];
      mesh.quad(vertex(a.inner), vertex(a.outer), vertex(b.outer), vertex(b.inner), 0xc1a5a0);
    }
  });
  mesh.withPaving(pavingAlong("slab", { x: doorX, z: doorZ }, roadJoin), () => {
    mesh.quad(atDoor(-doorHalf, paulHeight, doorEnd), atDoor(-doorHalf, paulHeight, kerbTop),
      atDoor(doorHalf, paulHeight, kerbTop), atDoor(doorHalf, paulHeight, doorEnd), 0xb7b8ad);
    mesh.quad(atDoor(-doorHalf, paulHeight, kerbTop), atDoor(-roadHalf, asphaltHeight, roadEnd),
      atDoor(roadHalf, asphaltHeight, roadEnd), atDoor(doorHalf, paulHeight, kerbTop), 0xb7b8ad);
  });

  const across = (section: Section, t: number): Vertex => [
    section.inner.x + (section.outer.x - section.inner.x) * t,
    paulHeight + 0.002,
    section.inner.z + (section.outer.z - section.inner.z) * t,
  ];
  mesh.withPaving(pavingAlong("slab", paulSections[3].outer, paulSections[6].outer), () => {
    for (let i = 4; i < paulSections.length; i++) {
      const from = paulSections[i - 1], to = paulSections[i];
      mesh.quad(across(from, 0.93), across(to, 0.93), across(to, 1), across(from, 1), 0xc8c9bf);
    }
  });
}
