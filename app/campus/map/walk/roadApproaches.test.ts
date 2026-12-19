import { expect, it } from "vitest";
import { avenuePosts } from "./avenue";
import { moveOnCampus } from "./campusGround";
import { approachLabels, approachPosts, drawRoadApproaches } from "./roadApproaches";
import { routeSurveyFixtures } from "./routeSurvey";
import { sidewalkHeight } from "./sidewalks";
import { sceneTrees } from "./walkScenery";
import { WorldMesh } from "./worldMesh";

it("exposes the west exit stripe beside the verge and keeps both sides of the divider open", () => {
  const mesh = new WorldMesh();
  drawRoadApproaches(mesh);
  const { positions } = mesh.finish();
  const points = [];
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], z = positions[i + 2];
    if (x < -9 && Math.abs(z + 41) < 0.02) points.push(x);
  }
  expect(points.length).toBeGreaterThan(1);
  const south = (Math.min(...points) + Math.max(...points)) / 2;
  for (const z of [-36, -21, -8, 2]) {
    const x = south + (z + 41) * (-9.71 - south) / 45.55;
    expect(sidewalkHeight(x, z)).toBe(0);
    expect(sidewalkHeight(x - 0.65, z)).toBeCloseTo(0.15);
  }
  const fixtures = routeSurveyFixtures.filter(p => p.x < -15 && p.x > -17 && p.z > -22 && p.z < -17);
  expect(fixtures).toHaveLength(2);
  expect(sidewalkHeight(-3.15, -19.6)).toBeCloseTo(0.15);
  expect(sidewalkHeight(-8, -19.6)).toBe(0);
  expect(sidewalkHeight(1.7, -19.6)).toBe(0);
  const start = {x: -10.43, z: -36.55};
  const end = moveOnCampus(start, 2.42, 19.03);
  expect(end.x).toBeCloseTo(-8.01);
  expect(end.z).toBeCloseTo(-17.52);
  expect(moveOnCampus(end, -2.42, -19.03).z).toBeCloseTo(start.z);
});

it("faces the right-hand arrow toward campus and both west arrows toward the exit", () => {
  const mesh = new WorldMesh();
  drawRoadApproaches(mesh);
  const { positions } = mesh.finish();
  const s = Math.sin(0.06), c = Math.cos(0.06);
  const tips = new Map<number,number>();
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]+1.81, z = positions[i+2]-17.8;
    const lateral = x*c-z*s, forward = x*s+z*c;
    if (Math.abs(Math.abs(forward)-1.68) < 0.001 &&
        [-6.36,-2.00,2.01].some(center => Math.abs(lateral-center)<0.001)) {
      tips.set(Math.round(lateral), Math.sign(forward));
    }
  }
  expect(tips).toEqual(new Map([[-6,-1],[-2,-1],[2,1]]));
});

it("keeps the lower lamp bases on the west pavement and clear of the walking line", () => {
  const lower = avenuePosts.filter(p => p.z < 230 && !approachPosts.includes(p));
  expect(lower).toHaveLength(9);
  for (const { x,z,radius } of lower) {
    expect(sidewalkHeight(x,z)).toBeCloseTo(0.15);
    expect(moveOnCampus({ x: x+1.1,z },-2.2,0).x-x).toBeGreaterThanOrEqual(0.35+radius);
  }
  const start = { x: -11.6,z: 21.2 };
  const end = moveOnCampus(start,2.8,89.5);
  expect(end.x).toBeCloseTo(-8.8);
  expect(end.z).toBeCloseTo(110.7);
  expect(moveOnCampus(end,-2.8,-89.5).z).toBeCloseTo(start.z);
});

it("keeps both kerbs and lanes open while the banner uprights block passage", () => {
  for (const [x, dx] of [[-10.9,0.65],[-4,1],[2,1.2],[6.1,1.2]]) {
    const start = { x, z: 43 };
    const end = moveOnCampus(start,dx,20);
    expect(end.z).toBeCloseTo(63);
    expect(moveOnCampus(end,-dx,-20).z).toBeCloseTo(start.z);
  }
  const [label] = approachLabels;
  const posts = approachPosts.filter(p => p.z === label.groundAnchor!.z);
  expect(posts).toHaveLength(2);
  for (const {x,z} of posts) {
    expect(sidewalkHeight(x,z)).toBeCloseTo(0.15);
    expect(sidewalkHeight(x - Math.sign(x)*0.45,z)).toBe(0);
    expect(moveOnCampus({ x, z: z-1 },0,2).z).toBeLessThan(z);
    expect(moveOnCampus({ x, z: z+1 },0,-2).z).toBeGreaterThan(z);
  }
  expect(label.center[1] - label.height / 2).toBeGreaterThan(4);
});

it("walks both pavement centres past the gate banner in both directions in 5 cm steps", () => {
  // At z = 53.4 the eastern support used to stand on the walking line.
  for (const [x, slope] of [[-10.59,0.0313],[5.38,0.06]]) {
    const steps = Math.ceil(Math.hypot(10*slope,10)/0.05);
    let at = { x: x-10*slope, z: 43.4 };
    let maxGap = 0, lowest = Infinity;
    for (const direction of [1,-1]) {
      const dz = direction*10/steps;
      for (let i = 1; i <= 2*steps; i++) {
        at = moveOnCampus(at,slope*dz,dz);
        const offset = i*dz-direction*10;
        maxGap = Math.max(maxGap,Math.hypot(at.x-x-slope*offset,at.z-53.4-offset));
        lowest = Math.min(lowest,sidewalkHeight(at.x,at.z));
      }
    }
    expect(maxGap).toBeLessThan(0.001);
    expect(lowest).toBeCloseTo(0.15);
  }
});

it("keeps the western trunks off the asphalt and the banner legible from the approach", () => {
  const pair = sceneTrees.filter(t => t.pine && t.x < 0 && t.z >= 72 && t.z < 83);
  expect(pair).toHaveLength(2);
  for (const t of pair) {
    const rail = -13.7 + (t.z - 53) * 0.85 / 27;
    expect(t.x - t.radius).toBeGreaterThan(rail);
    const walkCenter = -10.135 + (t.z - 68.03) * 0.0313;
    expect(t.x + t.radius).toBeLessThan(walkCenter - 1.2);
    expect(moveOnCampus({ x: t.x, z: t.z - 1 }, 0, 2).z).toBeLessThan(t.z);
  }
  const [front, back] = approachLabels;
  expect(back.text).toEqual(front.text);
  expect(back.center[2]).toBeGreaterThan(front.center[2]);
  expect(back.right[0]).toBe(-front.right[0]);
  expect(back.mirrorText).toBe(true);
});

it("paints the gym crossing across the carriageway without overrunning the green paths", () => {
  const mesh = new WorldMesh();
  drawRoadApproaches(mesh);
  const { positions } = mesh.finish();
  const across: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], z = positions[i+2];
    if (z < 296 || z > 312) continue;
    across.push(((x + 107.45)*63.9 + (z - 304.2)*33.7) / Math.hypot(63.9,33.7));
  }
  expect(Math.min(...across)).toBeLessThan(-3);
  expect(Math.max(...across)).toBeGreaterThan(3);
  expect(across.every(value => Math.abs(value) <= 3.3)).toBe(true);
});

it("keeps the two inbound bends clear on either side of the six fork delineators", () => {
  const posts = approachPosts.filter(p => p.x > 0 && p.z < -10);
  expect(posts).toHaveLength(6);
  for (const {x,z} of posts) {
    expect(moveOnCampus({ x: x-0.9,z },1.8,0).x).toBeLessThan(x);
  }
  for (const path of [
    [[9.22,-33.34],[1.69,-19.45],[-0.18,-9.32],[-0.5,4.9]],
    [[13.57,-17.62],[6.54,-13.04],[2.11,-6.89],[-0.5,4.9]],
  ]) {
    let at = { x: path[0][0], z: path[0][1] };
    for (const [x,z] of path.slice(1)) {
      at = moveOnCampus(at,x-at.x,z-at.z);
      expect(Math.hypot(x-at.x,z-at.z)).toBeLessThan(0.01);
    }
  }
});
