import geography from "./campus-geometry.json";
import { frontFace } from "./campusLandmarks";
import { danielGlassBand, danielWindowRows } from "./danielComplexRoof";
import { pavingAlong } from "./pavementFinish";
import { frame, type WorldMesh } from "./worldMesh";

// School VR 35 moves from the west plaza to the glass vestibule in scenes
// 35_1 and 35_6. The architect's exterior photo places it on the short end
// beneath Daniel's pale masonry. Width and the shallow sill rise are estimates.
const building = geography.buildings.find(({ id }) => id === 381133972)!;
const [, northX, northZ] = building.nodes.find(([id]) => id === 3843786973)!;
const [, southX, southZ] = building.nodes.find(([id]) => id === 3843786974)!;
const origin = { x: (northX + southX) / 2, z: (northZ + southZ) / 2 };
const yaw = Math.atan2(northZ - southZ, southX - northX);
const at = frame(origin.x, origin.z, yaw);
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const plazaY = 0.059, sillY = 0.108;
const near = -1.65, far = -10.5, halfWidth = 3.35;

function point(u: number, v: number) {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

const start = { ...point(0, -9.24), yaw, pitch: -0.045 };
const door = point(0, -0.51);
export const danielMainEntrance = { start, door, approach: [start, point(0, near), door] };

function pavingHeight(v: number) {
  return plazaY + (sillY - plazaY) * Math.max(0, (v - near) / -near);
}

export function danielMainEntranceHeight(x: number, z: number) {
  const dx = x - origin.x, dz = z - origin.z;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  if (Math.abs(u) <= halfWidth && v >= far && v <= 0) return pavingHeight(v);
}

export function drawDanielMainEntrance(mesh: WorldMesh) {
  function strip(left: number, right: number, front: number, back: number, color: number, lift = 0) {
    mesh.quad(at(left, pavingHeight(front) + lift, front), at(left, pavingHeight(back) + lift, back),
      at(right, pavingHeight(back) + lift, back), at(right, pavingHeight(front) + lift, front), color);
  }

  mesh.batch("ground", origin);
  mesh.withPaving(pavingAlong("slab", point(0, far), origin), () => {
    strip(-halfWidth, halfWidth, far, near, 0xc8c6b9);
    strip(-halfWidth, halfWidth, near, 0, 0xcbc9bd);
    for (const [left, width, color] of [[-2.85, 0.29, 0x929b99], [-1.61, 0.48, 0xe0c8a4],
      [-0.58, 0.29, 0x979b95], [0.92, 0.46, 0xdcc9aa], [2.30, 0.32, 0x929b99]]) {
      strip(left, left + width, far, near, color, 0.002);
      strip(left, left + width, near, -0.02, color, 0.002);
    }
  });

  mesh.batch("solid", origin);
  frontFace(at, mesh, -2.88, 2.88, 3.52, danielGlassBand, -0.075, 0xe0e0d6);
  for (const u of [-2.23, -0.76, 0.75, 2.19]) {
    for (const y of danielWindowRows) {
      frontFace(at, mesh, u - 0.24, u + 0.24, y, y + 1.91, -0.085, 0x56727a);
      frontFace(at, mesh, u - 0.24, u + 0.24, y, y + 0.48, -0.103, 0x354950);
      frontFace(at, mesh, u - 0.25, u + 0.25, y + 0.48, y + 0.55, -0.117, 0x9ba5a8);
    }
  }
  frontFace(at, mesh, -2.89, 2.89, sillY, 3.37, -0.083, 0x95a6a1);
  frontFace(at, mesh, -2.80, 2.80, sillY + 0.08, 3.29, -0.093, 0x496369);
  frontFace(at, mesh, -2.80, 2.80, 2.54, 2.65, -0.115, 0xc8cfc9);
  frontFace(at, mesh, -1.36, 1.36, sillY, sillY + 0.12, -0.119, 0xb4c2be);
  frontFace(at, mesh, 0.20, 1.57, 2.85, 3.05, -0.114, 0x3c7c85);
  for (const u of [-2.17, -1.33, -0.46, 0.46, 1.33, 2.17]) {
    frontFace(at, mesh, u - 0.037, u + 0.037, sillY, 3.31, -0.113, 0xbec9c6);
  }
  frontFace(at, mesh, -2.80, 2.80, 0.83, 0.91, -0.106, 0xa8b6b4);
  for (const u of [-0.12, 0.12]) {
    frontFace(at, mesh, u - 0.027, u + 0.027, 1.03, 1.37, -0.125, 0xd3d7cb);
  }
}
