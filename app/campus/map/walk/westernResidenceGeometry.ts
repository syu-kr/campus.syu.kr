import type { WorldPoint } from "./campusWorld";
import { frontFace } from "./campusLandmarks";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

const world = ([x, z]: number[]): WorldPoint => ({ x, z });

// Integrated and general GIS building information agree on each outline and
// the registration of both residence halls as five storeys over a basement.
export const edenBuilding = { id: 381133967, height: 20.9, points: [
  [-425.48,542.70], [-410.21,544.55], [-402.07,477.50], [-417.66,475.28],
  [-420.92,503.75], [-423.65,503.36], [-424.96,514.19], [-422.17,514.74],
].map(world) };

export const zionBuilding = { id: 382309968, height: 20.9, points: [
  [-262.19,639.90], [-261.93,639.49], [-247.14,640.47], [-246.87,636.34],
  [-246.45,629.97], [-246.13,625.23], [-313.40,621.13], [-314.17,636.92],
  [-298.79,637.86], [-299.02,638.68], [-285.84,639.36], [-285.96,641.33],
  [-275.50,641.67], [-275.12,639.17],
].map(world) };

// The previous OSM way joined the three faculty residences across their gaps.
// Each rectangular roof has its own GIS feature with a common registered height.
const facultyWing = (id: number, coordinates: number[][], name = "") => ({
  id, name, height: 7.55, points: coordinates.map(world), version: 0, sourceId: null,
});
export const facultyHousingBuildings = [
  facultyWing(1535572130, [[-495.15,434.56],[-493.43,444.69],[-479.98,442.42],[-481.67,432.04]], "삼육대학교 외국인교수사택"),
  facultyWing(8000000020, [[-479.20,433.58],[-477.29,443.47],[-463.74,441.11],[-465.62,430.80]]),
  facultyWing(8000000021, [[-462.71,431.39],[-460.60,441.57],[-446.90,438.82],[-448.94,428.77]]),
];

export function drawFacultyResidence(mesh: WorldMesh, building: (typeof facultyHousingBuildings)[number]) {
  const ring = building.points, eave = 5.70, ridge = building.height - 0.32;
  const [southWest, northWest, northEast, southEast] = ring;
  const at = frame(southWest.x, southWest.z, -Math.atan2(southEast.z - southWest.z, southEast.x - southWest.x));
  const width = Math.hypot(southEast.x - southWest.x, southEast.z - southWest.z), center = width / 2;
  const vertex = (p: WorldPoint, y: number): Vertex => [p.x,y,p.z];
  const ridgeAt = (t: number): Vertex => [(southWest.x + northWest.x) / 2 + (southEast.x + northEast.x - southWest.x - northWest.x) * t / 2,
    ridge, (southWest.z + northWest.z) / 2 + (southEast.z + northEast.z - southWest.z - northWest.z) * t / 2];
  const nearRidge = ridgeAt(0.27), farRidge = ridgeAt(0.73), clay = 0x9d6153;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    mesh.quad(vertex(a, 0), vertex(a, eave), vertex(b, eave), vertex(b, 0), i === 3 ? 0xf1f0e8 : i % 2 ? 0xe0d9c9 : 0xb89582);
  }
  mesh.quad(vertex(southWest,eave), nearRidge, farRidge, vertex(southEast,eave), clay);
  mesh.quad(vertex(northEast,eave), farRidge, nearRidge, vertex(northWest,eave), clay);
  mesh.triangle(vertex(northWest,eave), nearRidge, vertex(southWest,eave), clay);
  mesh.triangle(vertex(southEast,eave), farRidge, vertex(northEast,eave), clay);

  // June 2026: broad blue sunshades frame the brick centre and small gable.
  mesh.box(at, center, 0, -0.20, 2.65, building.height - 0.74, 0.44, 0xb4907e);
  mesh.triangle(at(center-1.58,building.height-0.74,-0.47), at(center,building.height,-0.47),
    at(center+1.58,building.height-0.74,-0.47), 0xe3d2b6);
  for (const [left, right] of [[0.56,center-1.48],[center+1.48,width-0.56]]) {
    // The hedge breaks at each wing's central tower (VR 08).
    const mid = (left + right) / 2;
    mesh.box(at, mid, 0, -0.44, right - left - 0.1, 0.67, 0.76, 0x426536);
    mesh.quad(at(left + 0.05, 0.67, -0.82), at(left + 0.29, 0.88, -0.48),
      at(right - 0.29, 0.88, -0.48), at(right - 0.05, 0.67, -0.82), 0x6e8f3c);
    for (const y of [0.94,3.62]) {
      frontFace(at, mesh, left, right, y, y + 1.15, -0.024, 0x678688);
      mesh.box(at, (left + right) / 2, y + 1.16, -0.28, right - left + 0.12, 0.18, 0.64, 0x398ec4);
      // June 1212020455: the blue sunshade tilts down over the full window band.
      mesh.quad(at(left, y + 1.31, -0.58), at(right, y + 1.31, -0.58),
        at(right, y + 0.95, -0.84), at(left, y + 0.95, -0.84), 0x4d9bca);
      for (let u = left + 0.95; u < right; u += 1.14) frontFace(at, mesh, u, u + 0.05, y, y + 1.15, -0.03, 0xd2d4ca);
    }
  }
  for (const y of [2.03,4.62]) {
    frontFace(at, mesh, center - 0.78, center + 0.78, y, y + 1.22, -0.44, 0xe6dfcf);
    for (const side of [-1, 1]) {
      const u = center + 0.36 * side;
      frontFace(at, mesh, u - 0.32, u + 0.32, y + 0.08, y + 1.14, -0.47, 0x63808a);
    }
  }
  mesh.box(at, center, 1.36, -0.72, 2.87, 0.19, 1.08, 0xd8d6c6);
  frontFace(at, mesh, center - 1.33, center + 1.33, 6.49, 6.78, -0.49, 0xe8d8c1);
}
