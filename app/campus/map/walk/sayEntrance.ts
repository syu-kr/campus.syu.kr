import type { WorldPoint } from "./campusWorld";
import { pavedWalk } from "./pavedWalk";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";
import { sayFrontWall, sayRearWall } from "./westAcademicGeometry";

// The school map's #5 pin and VR 06/16 identify the small tiled hall next to
// Samuel Hall. Kakao 1212020567 shows the same mass behind the trees in 2026.
// The northeast porch follows the published exterior photo. Roof extents,
// approach widths and threshold rise are estimated from public imagery.
const [leftFront, rightFront] = sayFrontWall;
const frontCenter = { x: (leftFront.x + rightFront.x) / 2, z: (leftFront.z + rightFront.z) / 2 };
const yaw = -Math.atan2(rightFront.z - leftFront.z, rightFront.x - leftFront.x);
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const at = frame(frontCenter.x, frontCenter.z, yaw);
const half = Math.hypot(rightFront.x - leftFront.x, rightFront.z - leftFront.z) / 2;
const depth = (sayRearWall[0].x - leftFront.x) * sin + (sayRearWall[0].z - leftFront.z) * cos;
const doorU = 1.76, porchFoot = -2.42, walkY = 0.047, thresholdY = 0.162;

function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

const court = { x: -296.00, z: 548.20 };
const walkway = [court, { x: -298.0, z: 550.3 }, { x: -298.0, z: 551.7 }, { x: -297.7, z: 553.6 },
  // Turn outside the rear corner before lining up with the gable.
  point(half + 0.95, depth + 1.20),
  point(half + 1.52, depth), point(half + 1.52, 3), point(half + 1.52, 0.08), point(half + 1.0, -2.36), point(doorU, -2.36)];
// The porch is on the far side. Face the first bend of the brick walk
// instead of sending a forward step straight into the back wall.
const firstTurn = walkway[1];
const start = { ...court, yaw: Math.atan2(firstTurn.x - court.x, firstTurn.z - court.z), pitch: -0.035 };
const door = point(doorU, -0.42);
export const sayEntrance = { start, door, approach: [...walkway, door] };

// A continuous brick footway wraps around the gable to the gray door apron.
const brickWalk = pavedWalk([...walkway, point(doorU - 0.85, -2.36)], 1.84, walkY);

export function sayEntranceHeight(x: number, z: number) {
  const dx = x - frontCenter.x, dz = z - frontCenter.z;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  if (Math.abs(u - doorU) <= 1.1 && v >= porchFoot - 1e-8 && v <= 0) {
    return walkY + (thresholdY - walkY) * (v - porchFoot) / -porchFoot;
  }
  if (brickWalk.contains(x, z)) return walkY;
}

export const sayEntranceFootprints = [{ points: [point(-half, 0), point(-half, depth), point(half, depth), point(half, 0)] }];

export const sayEntranceLabels: WorldLabel[] = [{
  text: "SAY", center: at(doorU, 2.52, -0.076), right: [cos, -sin], width: 0.66, height: 0.18, color: "#eadba6",
}];

export function drawSayEntrance(mesh: WorldMesh) {
  const brick = 0xa16c5b, roof = 0x746258, trim = 0xe0dcd0, glass = 0x57706c;
  brickWalk.draw(mesh, "brick", 0xa38674);
  mesh.batch("solid", frontCenter);
  // The hedge on the lawn side stops before the porch and return path.
  mesh.box(at, -3.16, 0, -0.35, 5.64, 0.69, 0.68, 0x497035);
  mesh.box(at, -1.86, 0.65, -0.35, 2.71, 0.17, 0.61, 0x698633);
  const l = doorU - 1.1, r = doorU + 1.1;
  mesh.withPaving(pavingAlong("concrete", point(doorU, porchFoot), frontCenter), () => {
    mesh.quad(at(l, walkY, porchFoot), at(l, thresholdY, 0), at(r, thresholdY, 0), at(r, walkY, porchFoot), 0xbdb9b0);
  });

  mesh.box(at, 0, 0, depth / 2, 2 * half, 0.33, depth, 0x86766a);
  mesh.box(at, 0, 0.33, depth / 2, 2 * half, 3.72, depth, brick);
  const edge = half + 0.23, eave = 4.0, ridge = 6.5;
  mesh.quad(at(-edge, eave, -0.26), at(-edge, ridge, depth / 2), at(edge, ridge, depth / 2), at(edge, eave, -0.26), roof);
  mesh.quad(at(-edge, ridge, depth / 2), at(-edge, eave, depth + 0.26), at(edge, eave, depth + 0.26), at(edge, ridge, depth / 2), 0x735750);
  for (const u of [-half, half]) {
    mesh.triangle(at(u, eave, -0.012), at(u, ridge - 0.09, depth / 2), at(u, eave, depth + 0.012), brick);
  }
  mesh.box(at, 0, eave - 0.04, -0.11, 2 * edge, 0.11, 0.19, trim);
  mesh.box(at, 0, eave - 0.04, depth + 0.11, 2 * edge, 0.11, 0.19, trim);

  function panel(left: number, right: number, low: number, high: number, v: number, color: number) {
    mesh.quad(at(left, low, v), at(left, high, v), at(right, high, v), at(right, low, v), color);
  }
  for (const [v, positions] of [[-0.034, [-3.89, -1.35, 4.12]], [depth + 0.034, [-4.15, -2.10, -0.03, 2.04, 4.11]]] as const) {
    const outward = Math.sign(v);
    for (const u of positions) {
      panel(u - 0.54, u + 0.54, 1.22, 2.60, v, trim);
      panel(u - 0.47, u + 0.47, 1.30, 2.52, v + outward * 0.014, glass);
      panel(u - 0.023, u + 0.023, 1.30, 2.52, v + outward * 0.021, trim);
    }
  }
  // Pale brick diagonals distinguish the two visible long façades.
  for (const v of [-0.014, depth + 0.014]) {
    for (const [u, y] of [[-5.1, 0.62], [-3.75, 0.61], [-2.35, 0.62], [1.15, 0.67], [2.5, 0.61]]) {
      mesh.quad(at(u, y, v), at(u, y + 0.11, v), at(u + 2.35, y + 2.28, v), at(u + 2.35, y + 2.17, v), 0xc3afa2);
    }
  }

  panel(doorU - 0.66, doorU + 0.66, thresholdY, 2.66, -0.044, trim);
  panel(doorU - 0.56, doorU + 0.56, thresholdY + 0.06, 2.22, -0.056, 0x4c605c);
  panel(doorU - 0.57, doorU + 0.57, 2.36, 2.64, -0.068, 0x40645f);
  panel(doorU - 0.023, doorU + 0.024, thresholdY, 2.24, -0.062, trim);
  mesh.box(at, doorU + 0.13, 0.93, -0.084, 0.028, 0.29, 0.034, trim);
  const canopy = [[-0.03, 2.90], [-0.28, 2.91], [-0.62, 2.84], [-0.83, 2.67]] as const;
  for (let i = 1; i < canopy.length; i++) {
    const [a, ya] = canopy[i - 1], [b, yb] = canopy[i];
    mesh.quad(at(doorU - 0.98, yb, b), at(doorU - 0.98, ya, a), at(doorU + 0.98, ya, a), at(doorU + 0.98, yb, b), 0x527c73);
  }
}
