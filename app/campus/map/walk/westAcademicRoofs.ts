import type { WorldPoint } from "./campusWorld";
import { musicBuilding, samuelBuilding, smithBuilding, theologyBuilding } from "./westAcademicGeometry";
import type { Vertex, WorldMesh } from "./worldMesh";

const atHeight = ({ x, z }: WorldPoint, y: number): Vertex => [x, y, z];
const mix = (a: WorldPoint, b: WorldPoint, t: number): WorldPoint => ({
  x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t,
});

function hippedRoof(mesh: WorldMesh, [a, b, c, d]: readonly WorldPoint[], eave: number, peak: number,
  hip: number, color: number, dark: number) {
  const from = mix(a, d, 0.5), to = mix(b, c, 0.5);
  const first = atHeight(mix(from, to, hip), peak), last = atHeight(mix(to, from, hip), peak);
  const vertices = [a, b, c, d].map(point => atHeight(point, eave));
  mesh.quad(vertices[0], first, last, vertices[1], color);
  mesh.quad(vertices[2], last, first, vertices[3], dark);
  mesh.triangle(vertices[0], vertices[3], first, dark);
  mesh.triangle(vertices[1], last, vertices[2], color);
}

function raisedRoof(mesh: WorldMesh, ring: WorldPoint[], from: number, to: number, wall: number, finish: number) {
  mesh.floor(ring, to, finish);
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    mesh.quad(atHeight(a, from), atHeight(a, to), atHeight(b, to), atHeight(b, from), wall);
  });
}

export function drawWestAcademicRoof(mesh: WorldMesh, id: number) {
  if (id === theologyBuilding.id) {
    const p = theologyBuilding.points;
    hippedRoof(mesh, [p[6], p[21], p[16], p[11]], theologyBuilding.height, 17.75, 0.19, 0xb5b7ac, 0xa7afa9);
    return;
  }
  if (id === smithBuilding.id) {
    const p = smithBuilding.points;
    const end = { x: p[5].x + p[1].x - p[0].x, z: p[5].z + p[1].z - p[0].z };
    const junction = mix(p[2], p[5], 0.6);
    hippedRoof(mesh, [p[0], p[5], end, p[1]], smithBuilding.height, 6.4, 0.12, 0xae7056, 0x855444);
    hippedRoof(mesh, [p[3], p[2], junction, p[4]], smithBuilding.height, 6.28, 0.06, 0xae7056, 0x855444);
    return;
  }
  if (id === samuelBuilding.id) {
    const p = samuelBuilding.points;
    raisedRoof(mesh, [p[0], p[1], p[2], p[3]], 11.5, 12.94, 0xd9d7c9, 0x729b84);
    return;
  }
  if (id === musicBuilding.id) {
    const p = musicBuilding.points;
    raisedRoof(mesh, [p[1], p[2], p[3], { x: -230.86, z: 563.51 }], 12.75, 15.45, 0xe0dcd1, 0x7ba28d);
    raisedRoof(mesh, [p[9], p[10], p[11], { x: -244.3, z: 588.9 }], 12.75, 15.9, 0xe0dcd1, 0x7ba28d);
    raisedRoof(mesh, [p[6], p[7], { x: -247.51, z: 563.46 }, { x: -238.96, z: 571.80 }],
      12.75, 15.6, 0xa87763, 0x80a18a);
    raisedRoof(mesh, [{ x: -240.7, z: 566.86 }, { x: -243.82, z: 563.31 }, { x: -246.5, z: 565.56 },
      { x: -243.39, z: 569.1 }], 15.6, 17.7, 0xb2816f, 0x859e8c);
  }
}
