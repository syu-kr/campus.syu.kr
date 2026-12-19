import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// S10 follows the south planter. Stop at the visible west end, without
// inferring another public through route under the crowns.
export const slopeStart = { z: 685.5, left: -94.7, right: -87.45, y: 0.035 };
export const slopeEnd = { z: 698.25, left: -97.3, right: -87.1, y: 0.54 };
function join(z: number) {
  const t = (z - slopeStart.z) / (slopeEnd.z - slopeStart.z);
  return { x: slopeStart.left + (slopeEnd.left - slopeStart.left) * t, z,
    y: slopeStart.y + (slopeEnd.y - slopeStart.y) * t };
}
const south = join(690.06), northStation = join(692.03);
const upper = { x: -101, z: 691.25, y: 0.05 }, lower = { x: -101, z: 689.28, y: 0.05 };
const farSouth = { x: -121, z: 686.3, y: 0.05 }, farNorth = { x: -121, z: 688.27, y: 0.05 };
// The February Naver view and June 1288 show the red pavers meeting
// the chamfer of the brick bed. Its intersection with the sloped lane
// is 0.56 m north of the original section used for the walking axis.
const planterWest = { x: -113.394, y: upper.y, z: 689.65 };
const planterEdge = { ...upper, z: 691.497 };
const planterTurn = { x: -96.886, z: 692.109, y: 0.274 };
const north = join(692.5925);
// Cut the flush pale sill into the sloping surface. A flat overlay can
// disappear beneath the pavers near the uphill end.
function inset(p: typeof south, towards: typeof south) {
  const t = 0.145 / Math.hypot(towards.x - p.x, towards.z - p.z);
  return { x: p.x + t * (towards.x - p.x), z: p.z + t * (towards.z - p.z), y: p.y + t * (towards.y - p.y) };
}
const a = inset(south, lower), b = inset(north, planterTurn);
const panels = [
  [farSouth, farNorth, planterWest], [farSouth, planterWest, lower], [lower, planterWest, planterEdge],
  [lower, planterEdge, planterTurn], [lower, planterTurn, b], [lower, b, a],
];
const sill = [[a, b, north], [a, north, south]];
const surface = [...panels, ...sill];
export const labSidePath = {
  points: [[farSouth,farNorth],[lower,upper],[south,northStation]].map(([a,b]): [number,number] => [(a.x+b.x)/2,(a.z+b.z)/2]),
  width: 1.95, color: 0xb08876,
};
export function labSideHeight(x: number, z: number) {
  if (x < farSouth.x || x > south.x || z < farSouth.z || z > north.z) return undefined;
  for (const [a, b, c] of surface) {
    if (!insideRing(x, z, [a,b,c])) continue;
    const area = (b.x-a.x)*(c.z-a.z) - (c.x-a.x)*(b.z-a.z);
    const u = ((x-a.x)*(c.z-a.z) - (z-a.z)*(c.x-a.x))/area;
    const v = ((z-a.z)*(b.x-a.x) - (x-a.x)*(b.z-a.z))/area;
    return a.y + u*(b.y-a.y) + v*(c.y-a.y);
  }
}

// February 2026 Naver 0VvZuPpWDw9yjIKdhiQu3g and SYU VR 20.
// The light stone edge turns into the path, with a flush strip at the join.
// Rock sizes and the radius of the planted corner are photographic estimates.
const stones = [
  { x: -96.56, z: 686.39, radius: 0.44, height: 0.58 },
  { x: -97.03, z: 686.97, radius: 0.51, height: 0.75 },
  { x: -96.41, z: 687.54, radius: 0.31, height: 0.51 },
];
export const labCornerFootprints = stones.map(({ x, z, radius }) => ({
  points: Array.from({ length: 5 }, (_, i) => ({
    x: x + radius * Math.cos(2 * Math.PI * i / 5), z: z + radius * Math.sin(2 * Math.PI * i / 5),
  })),
}));

function drawLabCorner(mesh: WorldMesh) {
  mesh.batch("solid", south);
  const rim = [join(685.55), join(689.31), { x: -95.68, z: 689.74, y: 0.197 },
    { x: -96.11, z: 689.99, y: 0.194 }, lower];
  const anchor: Vertex = [-99.7, 0.035, 685.48];
  const top = (p: typeof lower, inset: number): Vertex =>
    [p.x + (anchor[0] - p.x) * inset, p.y + 0.026, p.z + (anchor[2] - p.z) * inset];
  for (let i = 1; i < rim.length; i++) {
    const a = rim[i - 1], b = rim[i];
    mesh.triangle(anchor, top(a, 0.03), top(b, 0.03), 0x889453);
    mesh.quad(top(a, 0), top(b, 0), top(b, 0.03), top(a, 0.03), 0xcccbbf);
    mesh.quad([a.x, 0, a.z], [b.x, 0, b.z], top(b, 0), top(a, 0), 0xaea99c);
  }
  for (const { x, z, radius, height } of stones) {
    mesh.column([x, 0.025, z], [x - 0.04, height * 0.64, z], radius * 0.87, radius, 0x6b6a63, 5, false);
    mesh.column([x - 0.04, height * 0.64, z], [x + 0.035, height, z + 0.05], radius, radius * 0.68, 0x918e87, 5);
  }

  // 1288 at 256° looking down, Naver 2026.02 and VR 20: a grate in
  // the asphalt at the tapered end of the wall, not across the brick path.
  const corner = frame(-93.55, 684.3, -0.15);
  mesh.quad(corner(-0.39, 0.044, -0.46), corner(-0.39, 0.044, 0.46),
    corner(0.06, 0.044, 0.46), corner(0.06, 0.044, -0.46), 0x343c3d);
  for (let i = 0; i < 9; i++) {
    const v = i * 0.1 - 0.41;
    mesh.quad(corner(-0.39, 0.05, v), corner(-0.39, 0.05, v + 0.023),
      corner(0.06, 0.05, v + 0.023), corner(0.06, 0.05, v), 0x9b9a8c);
  }
  mesh.triangle([-94.76, 0.035, 683.16], [-94.94, 0.32, 685.48], [-94.94, 0.035, 685.48], 0xa9a89d);
  mesh.quad([-94.94, 0.035, 685.48], [-94.94, 0.32, 685.48], [-120.5, 0.32, 680.39],
    [-120.5, 0.035, 680.39], 0xbab7ab);
}

// The winter view exposes the light kerb. In June the grass conceals most
// of it. Cross the direction of travel so the tufts read from either end.
function drawLabVerge(mesh: WorldMesh) {
  const a = farSouth, b = lower;
  mesh.quad([a.x, 0.071, a.z], [b.x, 0.071, b.z], [b.x, 0.071, b.z - 0.12], [a.x, 0.071, a.z - 0.12], 0xbab7a9);
  const verge = (x: number, y: number, inset: number): Vertex =>
    [x, y, a.z + (x - a.x) * 0.149 - inset];
  mesh.withFinish("greenery", () => {
    const end = -96.28;
    mesh.quad(verge(a.x, 0.06, 0.16), verge(end, 0.18, 0.16),
      verge(end, 0.52, 0.68), verge(a.x, 0.45, 0.68), 0x708c41);
    mesh.quad(verge(a.x, 0.45, 0.68), verge(end, 0.52, 0.68),
      verge(end, 0.12, 4.4), verge(a.x, 0.16, 5.4), 0x91a753);
    for (let j = 0; j < 13; j++) {
      const x = end - 24 * (j / 12) ** 1.6;
      const edge = j === 0 ? 0.65 : 0.19;
      const step = (j === 0 ? 3.85 : 4.5) / 9;
      for (let i = 0; i < 9; i++) {
        const h = 0.58 + ((i * 3 + j * 4) % 7) * 0.071;
        const inset = edge + i * step;
        mesh.painted(verge(x, 0.02, inset), verge(x - 0.24, h, inset + 0.15),
          verge(x, 0.02, inset + step), [0x516a33, 0x96a956, 0x516a33]);
      }
    }
  });
}

export function drawLabSidePath(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("brick", farSouth, lower), () => {
    for (const [a,b,c] of panels) mesh.triangle([a.x,a.y,a.z],[b.x,b.y,b.z],[c.x,c.y,c.z], labSidePath.color);
  });
  for (const [a,b,c] of sill) mesh.triangle([a.x,a.y,a.z],[b.x,b.y,b.z],[c.x,c.y,c.z], 0xd5d2c8);
  drawLabVerge(mesh);
  mesh.quad([lower.x,0,lower.z],[lower.x,lower.y,lower.z],[south.x,south.y,south.z],[south.x,0,south.z], 0x897263);
  drawLabCorner(mesh);
}
