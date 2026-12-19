import { expect, it } from "vitest";
import { bounds, walkableBoundary } from "./campusWorld";
import { drawGate, gateFootprints, gateLabels } from "./gate";
import { gateLandscapeFootprints } from "./gateLandscape";
import { createGroundMovement } from "./groundMovement";
import { WorldMesh } from "./worldMesh";
import { terrainHeight } from "./terrain";

it("leaves both lanes and the western pedestrian passage open while blocking the guardhouse", () => {
  const move = createGroundMovement(bounds, walkableBoundary, gateFootprints, []);
  for (const x of [-12.75, -6.7, -0.3]) {
    expect(move({ x, z: 0 }, 0, 15).z).toBeCloseTo(15);
  }
  expect(move({ x: 8.1, z: 0 }, 0, 15).z).toBeLessThan(6);
});

it("leaves the rotary path between the planting beds open and blocks the campus guide panel", () => {
  const move = createGroundMovement(bounds, walkableBoundary, gateLandscapeFootprints, []);
  let at = { x: -137.65, z: 378.38 };
  for (const destination of [{ x: -133.3, z: 379.25 }, { x: -129, z: 380.4 }]) {
    at = move(at, destination.x - at.x, destination.z - at.z);
    expect(Math.hypot(at.x - destination.x, at.z - destination.z)).toBeLessThan(0.05);
  }
  expect(move({ x: 10.75, z: 19.5 }, 0, 4).z).toBeLessThan(21.5);
});

it("places the English inscription on the west and gives all five Korean letters a front and a back", () => {
  expect(gateLabels.filter(label => label.center[0] < 0).map(label => label.text)).toEqual(["SAHMYOOK", "UNIVERSITY"]);
  expect(gateLabels.find(label => label.text === "1906")?.center[0]).toBeGreaterThan(0);
  const mesh = new WorldMesh();
  drawGate(mesh);
  const { positions } = mesh.finish();
  const front = new Set<number>(), back = new Set<number>();
  const anchor = gateLabels[0].groundAnchor!;
  const base = terrainHeight(anchor.x, anchor.z);
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1] - base, z = positions[i + 2] - 6.8;
    const u = x * Math.cos(0.06) - z * Math.sin(0.06);
    const depth = x * Math.sin(0.06) + z * Math.cos(0.06);
    const letter = Math.floor((u - 15.6) / 2.105);
    if (y < 0.55 || y > 2.1 || letter < 0 || letter > 4) continue;
    if (Math.abs(depth + 1.98) < 0.001) front.add(letter);
    if (Math.abs(depth + 1.65) < 0.001) back.add(letter);
  }
  expect([...front].sort()).toEqual([0, 1, 2, 3, 4]);
  expect([...back].sort()).toEqual([0, 1, 2, 3, 4]);
});
