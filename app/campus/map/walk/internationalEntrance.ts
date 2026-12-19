import { pavingAlong } from "./pavementFinish";
import type { WorldPoint } from "./campusWorld";
import { centennialEastAxis } from "./centennialGeometry";
import { frame, type WorldMesh } from "./worldMesh";
import type { WorldLabel } from "./worldLabels";

// Kakao 1212021212 (June 2026) and SYU's #6 facade photo show the brick
// ramp offset from the signed doorway and four stone risers at the glass.
// Register the paving intersection in SYU's overhead photo #3 to the
// GIS east eave. Door recess, paving dimensions and levels are photo estimates.
const { x, z, yaw: facadeYaw } = centennialEastAxis;
const sin = Math.sin(facadeYaw), cos = Math.cos(facadeYaw);
const origin = { x, z };
const at = frame(x, z, facadeYaw);
const roadY = 0.032, walkY = 0.74, rise = 0.151;
const rampCenter = 3.45, rampHalf = 1.5, rampFoot = -8.9, walkFront = -3.02, walkBack = -1.65;
const stepsFront = walkBack, tread = 0.29, count = 4, stepsBack = stepsFront + count * tread;
const halfStep = 1.53, thresholdY = walkY + count * rise;

function point(u: number, v: number): WorldPoint {
  const [px, , pz] = at(u, 0, v);
  return { x: px, z: pz };
}

const start = { ...point(rampCenter, -17.4), yaw: facadeYaw, pitch: 0.09 };
const door = point(0, -0.44);
export const internationalEntrance = {
  start,
  door,
  approach: [start, point(rampCenter, rampFoot), point(rampCenter, -2.35), point(0, -2.35), door],
};

type Strip = { left: number; right: number; front: number; back: number; frontY: number; backY: number };
const ramp: Strip = { left: rampCenter - rampHalf, right: rampCenter + rampHalf,
  front: rampFoot, back: walkFront, frontY: roadY, backY: walkY };
const walk: Strip = { left: -12, right: 6.6, front: walkFront, back: walkBack, frontY: walkY, backY: walkY };
const steps = Array.from({ length: count }, (_, i) => {
  const y = walkY + (i + 1) * rise;
  return { left: -halfStep, right: halfStep, front: stepsFront + i * tread, back: stepsFront + (i + 1) * tread,
    frontY: y, backY: y };
});
const landing: Strip = { left: -halfStep, right: halfStep, front: stepsBack, back: 0,
  frontY: thresholdY, backY: thresholdY };
const walkableStrips = [landing, ...steps, ramp, walk];
const northEnd = 18.84;
const banks = [[walk.left, ramp.left], [ramp.right, walk.right]] as const;

function heightAt(v: number, strip: Strip) {
  return strip.frontY + (strip.backY - strip.frontY) * (v - strip.front) / (strip.back - strip.front);
}

function northWalkHeight(u: number) {
  return walkY + (roadY - walkY) * (u - walk.right) / (northEnd - walk.right);
}

function bankHeight(u: number, v: number) {
  const across = (v - rampFoot) / (walkFront - rampFoot);
  const along = Math.max(0, (u - walk.right) / (northEnd - walk.right));
  return roadY + (walkY - roadY) * Math.max(0, across - along);
}

export function internationalEntranceHeight(x: number, z: number) {
  const dx = x - origin.x, dz = z - origin.z;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  const tolerance = 1e-8;
  for (const strip of walkableStrips) {
    if (u >= strip.left - tolerance && u <= strip.right + tolerance && v >= strip.front - tolerance && v <= strip.back + tolerance) {
      return heightAt(v, strip);
    }
  }
  if (u > walk.right && u <= northEnd && v >= walkFront && v <= walkBack) return northWalkHeight(u);
  if (v >= rampFoot && v <= walkFront &&
      (banks.some(([left, right]) => u >= left && u <= right) || (u >= walk.right && u <= northEnd))) {
    return bankHeight(u, v);
  }
}

export const internationalEntranceFootprints = [
  // Clipped hedge borders have open ends at the road and upper frontage walk.
  ...[ramp.left - 0.24, ramp.right].map(u => ({ points: [point(u, rampFoot + 0.38),
    point(u + 0.24, rampFoot + 0.38), point(u + 0.24, walkFront - 0.34), point(u, walkFront - 0.34)] })),
];

export const internationalEntranceLabels: WorldLabel[] = [{
  text: "국제교육관", center: at(0, thresholdY + 2.41, -0.175), right: [cos, -sin],
  width: 1.36, height: 0.21, color: "#e5e8de",
}];

export function drawInternationalEntrance(mesh: WorldMesh) {
  const paver = 0xbc9278, stone = 0xc7c6bd;
  const brick = pavingAlong("brick", point(rampCenter, rampFoot), point(rampCenter, walkFront));
  const stair = pavingAlong("slab", point(0, stepsFront), point(0, stepsBack));
  function stripSurface(strip: Strip, color: number) {
    const { left, right, front, back, frontY, backY } = strip;
    mesh.quad(at(left, frontY, front), at(left, backY, back), at(right, backY, back), at(right, frontY, front), color);
  }
  function panel(left: number, right: number, low: number, high: number, depth: number, color: number) {
    mesh.quad(at(left, low, depth), at(left, high, depth), at(right, high, depth), at(right, low, depth), color);
  }

  // The aerial shows a roadside paved apron after the foot of the brick ramp.
  mesh.batch("ground", origin);
  mesh.withPaving(pavingAlong("asphalt", origin), () => {
    mesh.floor([point(-6.2, rampFoot), point(12.5, rampFoot), point(15.5, -14.4),
      point(10, -19.5), point(-7.2, -19.5)], 0.025, 0x797e7a);
  });

  mesh.batch("solid", origin);
  mesh.withPaving(brick, () => {
    stripSurface(ramp, paver);
    stripSurface(walk, paver);
  });
  for (const [left, right] of banks) {
    stripSurface({ left, right, front: rampFoot, back: walkFront, frontY: roadY, backY: walkY }, 0x819c64);
  }
  const sideBrick = pavingAlong("brick", point(walk.right, walkFront), point(northEnd, walkFront));
  mesh.withPaving(sideBrick, () => {
    mesh.quad(at(walk.right, walkY, walkFront), at(walk.right, walkY, walkBack),
      at(northEnd, roadY, walkBack), at(northEnd, roadY, walkFront), paver);
  });
  mesh.quad(at(walk.right, roadY, rampFoot), at(walk.right, walkY, walkFront),
    at(northEnd, roadY, walkFront), at(northEnd, roadY, rampFoot), 0x819c64);
  for (const edge of [ramp.left, ramp.right + 0.24]) {
    const u = edge - 0.24, f = rampFoot + 0.38, b = walkFront - 0.34;
    const low = heightAt(f, ramp), high = heightAt(b, ramp);
    stripSurface({ left: u, right: edge, front: f, back: b, frontY: low + 0.18, backY: high + 0.18 }, 0x5e7842);
    for (const side of [u, edge]) {
      mesh.quad(at(side, low, f), at(side, low + 0.18, f), at(side, high + 0.18, b), at(side, high, b), 0x5a723e);
    }
  }
  // The sloping lawns have low clipped oval beds in both the aerial and street view.
  for (const [u, v, width, depth] of [[-8.8, -6.0, 1.65, 0.78], [-4.75, -5.75, 1.43, 1.0],
    [-1.1, -6.1, 1.48, 0.74], [7.1, -6.05, 1.43, 0.81], [10.6, -5.3, 1.05, 0.81]]) {
    function rim(theta: number, scale: number, lift: number) {
      const x = u + Math.cos(theta) * width * scale, z = v + Math.sin(theta) * depth * scale;
      return at(x, bankHeight(x, z) + lift, z);
    }
    const middle = at(u, bankHeight(u, v) + 0.046, v);
    for (let i = 0; i < 14; i++) {
      const a = i * Math.PI / 7, b = (i + 1) * Math.PI / 7;
      mesh.quad(rim(a, 1, 0.012), rim(a, 0.86, 0.095), rim(b, 0.86, 0.095), rim(b, 1, 0.012), 0x607642);
      mesh.triangle(middle, rim(b, 0.86, 0.095), rim(a, 0.86, 0.095), i % 3 === 0 ? 0xb6aa55 : 0x768f48);
    }
  }
  for (const step of steps) {
    mesh.withPaving(stair, () => stripSurface(step, stone));
    panel(step.left, step.right, step.frontY - rise, step.frontY, step.front, 0xaba99f);
    for (const u of [step.left, step.right]) {
      mesh.quad(at(u, walkY, step.front), at(u, step.frontY, step.front),
        at(u, step.backY, step.back), at(u, walkY, step.back), 0xaaa99f);
    }
  }
  mesh.withPaving(stair, () => stripSurface(landing, stone));

  mesh.box(at, 0, thresholdY, -0.102, 2.55, 2.8, 0.12, 0x777e76);
  panel(-1.14, 1.14, thresholdY + 0.055, thresholdY + 2.65, -0.167, 0x354a49);
  panel(-0.67, 0.67, thresholdY + 2.13, thresholdY + 2.66, -0.171, 0x425553);
  panel(-1.14, 1.14, thresholdY + 2.08, thresholdY + 2.13, -0.173, 0x9baba7);
  for (const mullion of [-0.78, 0, 0.78]) {
    panel(mullion - 0.026, mullion + 0.027, thresholdY + 0.054, thresholdY + 2.11, -0.173, 0x9baba7);
  }
  for (const handle of [-0.11, 0.11]) {
    mesh.box(at, handle, thresholdY + 0.91, -0.196, 0.031, 0.57, 0.045, 0xbec5ba);
  }
}
