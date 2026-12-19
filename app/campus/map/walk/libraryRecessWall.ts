import { frontFace } from "./campusLandmarks";
import { libraryBuilding } from "./centralBuildingGeometry";
import type { WorldPoint } from "./campusWorld";
import { frame, type WorldMesh } from "./worldMesh";

const [south, north] = libraryBuilding.points;
const samePoint = (a: WorldPoint, b: WorldPoint) => a.x === b.x && a.z === b.z;

export function isLibraryRecessWall(a: WorldPoint, b: WorldPoint) {
  return (samePoint(a, north) && samePoint(b, south)) || (samePoint(a, south) && samePoint(b, north));
}

export function drawLibraryRecessWall(mesh: WorldMesh) {
  const width = Math.hypot(south.x - north.x, south.z - north.z);
  const wall = frame(north.x, north.z, Math.atan2(north.z - south.z, south.x - north.x));
  frontFace(wall, mesh, 0, width, 0, libraryBuilding.height, 0, 0xa47460);
  frontFace(wall, mesh, 0, width, libraryBuilding.height - 0.26, libraryBuilding.height, -0.025, 0xb5b8ad);

  // February 2019 and February 2026 street views show these two separate
  // windows above the timber screen. Heights and hood projections are photo fits.
  for (const center of [8.47, 10.64]) {
    const jamb = 0.79;
    frontFace(wall, mesh, center - jamb, center + jamb, 2.2, 4.16, -0.025, 0x4b4a40);
    frontFace(wall, mesh, center - jamb + 0.07, center + jamb - 0.07, 2.28, 3.02, -0.036, 0x4a615c);
    frontFace(wall, mesh, center - jamb + 0.07, center + jamb - 0.07, 3.10, 4.09, -0.036, 0x77867d);
    frontFace(wall, mesh, center - 0.02, center + 0.02, 2.28, 3.02, -0.04, 0x494b40);
    mesh.box(wall, center, 4.16, -0.10, 1.72, 0.10, 0.24, 0xd9d9cc);
    mesh.quad(wall(center - 0.86, 4.16, -0.22), wall(center + 0.86, 4.16, -0.22),
      wall(center + 0.86, 4.16, 0), wall(center - 0.86, 4.16, 0), 0xbfbfb0);
  }
}
