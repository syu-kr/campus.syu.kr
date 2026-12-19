import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { eastGateLabels, eastGatePavementHeight, eastGateRoadFrame } from "./eastGate";

function point(u: number, v: number) {
  const [x, , z] = eastGateRoadFrame(u, 0, v);
  return { x, z };
}

it("shows the 30 plate to outbound walkers and keeps a clear path behind the pole", () => {
  const sign = eastGateLabels.find(label => label.text === "30" && !label.onPavement)!;
  const origin = point(0, 0), right = point(1, 0);
  expect(sign.right[0]).toBeCloseTo(origin.x - right.x);
  expect(sign.right[1]).toBeCloseTo(origin.z - right.z);
  const post = point(-2.64, -34.4), curb = point(-1.4, -34.4);
  expect(Math.hypot(sign.center[0] - post.x, sign.center[2] - post.z)).toBeLessThan(0.3);
  const stop = moveOnCampus(curb, post.x - curb.x, post.z - curb.z);
  expect(Math.hypot(post.x - stop.x, post.z - stop.z)).toBeGreaterThan(0.35);

  const from = point(-4.58, -29), to = point(-3.88, -35.6);
  for (const p of [from, to]) expect(eastGatePavementHeight(p.x, p.z)).toBeCloseTo(0.145);
  const reached = moveOnCampus(from, to.x - from.x, to.z - from.z);
  expect(Math.hypot(reached.x - to.x, reached.z - to.z)).toBeLessThan(0.01);
});

it("keeps the exit lettering inside the two yellow tables and facing away from campus", () => {
  const marks = eastGateLabels.filter(label => label.onPavement);
  expect(marks.map(label => label.text).join("")).toBe("일단정지");
  const origin = point(0, 0), right = point(1, 0), ahead = point(0, 1);
  for (const mark of marks) {
    const dx = mark.center[0] - origin.x, dz = mark.center[2] - origin.z;
    const u = dx * (right.x - origin.x) + dz * (right.z - origin.z);
    const v = dx * (ahead.x - origin.x) + dz * (ahead.z - origin.z);
    expect(u + mark.width / 2).toBeLessThan(-1);
    expect(u - mark.width / 2).toBeGreaterThan(-4.2);
    expect(v - mark.height / 2).toBeGreaterThan(20.13);
    expect(v + mark.height / 2).toBeLessThan(27.67);
    expect(mark.right[0]).toBeCloseTo(origin.x - right.x);
    expect(mark.right[1]).toBeCloseTo(origin.z - right.z);
  }
});

it("passes the rack and the opposite garden on the two footways without entering either", () => {
  for (const [u, v, edge] of [[-6.36, 35.6, -8.24], [5.88, 28.6, 9.45]]) {
    const p = point(u, v), q = point(edge, v);
    expect(eastGatePavementHeight(p.x, p.z)).toBeCloseTo(0.145);
    const stopped = moveOnCampus(p, q.x - p.x, q.z - p.z);
    expect(Math.hypot(stopped.x - q.x, stopped.z - q.z)).toBeGreaterThan(0.75);
    for (const direction of [-1, 1]) {
      const end = point(u, v + 2 * direction);
      const reached = moveOnCampus(p, end.x - p.x, end.z - p.z);
      expect(Math.hypot(reached.x - end.x, reached.z - end.z)).toBeLessThan(0.01);
    }
  }
});
