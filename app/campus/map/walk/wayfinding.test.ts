import { expect, it } from "vitest";
import { bounds, buildings, roads, walkableBoundary } from "./campusWorld";
import { createGroundMovement, distanceToEdge, insideRing } from "./groundMovement";
import { drawWayfinding, signPosts, wayfindingLabels } from "./wayfinding";
import { WorldMesh } from "./worldMesh";

it("preserves the three photographed branches and their nine place names on the blue face", () => {
  const blue = wayfindingLabels.filter(label => label.center[2] < 380);
  expect(blue.filter(label => label.right[0] > 0).map(label => label.text)).toEqual([
    "브니엘관", "에덴관", "제명호", "대학교회", "시온관", "대강당",
    "태강삼육", "다니엘·요한관", "체육문화센터", "C", "B", "A",
  ]);
  const rear = blue.filter(label => label.right[0] < 0);
  expect(rear.map(label => label.text)).toEqual(["정 문", "↑"]);
  expect(rear[0].center[1]).toBeGreaterThan(rear[1].center[1]);
  expect(blue.every(label => Math.abs(Math.hypot(...label.right) - 1) < 1e-7)).toBe(true);
  const mesh = new WorldMesh();
  drawWayfinding(mesh);
  expect(mesh.finish().positions.every(Number.isFinite)).toBe(true);
});

it("mounts the blue sign on the east pavement between the two photographed viewpoints", () => {
  const post = signPosts[0];
  const avenue = roads.find(road => road.id === 1485896230)!;
  const a = avenue.points.find(p => p.z === 320.6)!;
  const b = avenue.points.find(p => p.z === 363.3)!;
  const eastOffset = ((post.x - a.x) * (b.z - a.z) - (post.z - a.z) * (b.x - a.x)) / Math.hypot(b.x - a.x, b.z - a.z);
  expect(post.z).toBeGreaterThanOrEqual(356);
  expect(post.z).toBeLessThanOrEqual(360);
  expect(eastOffset).toBeGreaterThan(avenue.width / 2);
  expect(eastOffset).toBeLessThan(avenue.width / 2 + 2.72);
});

it("keeps the Solomon bend clear and points visitors from the library crossing", () => {
  const rows = (z: number, front: boolean) => wayfindingLabels.filter(label => Math.abs(label.center[2] - z) < 2 &&
    (label.right[0] > 0) === front).map(label => label.text);
  expect(rows(457.1, true)).toEqual([]);
  expect(rows(457.1, false)).toEqual([]);
  expect(signPosts.some(p => Math.hypot(p.x + 110, p.z - 457.1) < 1)).toBe(false);
  expect(rows(500.7, true)).toEqual(["→", "중앙도서관", "Central Library", "↓", "백주년기념관", "Centennial Memorial Hall"]);
  expect(rows(500.7, false)).toEqual(["↑", "백주년기념관", "Centennial Memorial Hall", "↑", "정문", "Main Gate"]);
  expect(rows(573.8, true)).toEqual(["↖", "제1실습관", "Practice Building 1", "↘", "후문(동문)", "East Gate"]);
});

it("keeps posts off the mapped roadway and outside buildings, with a solid base at each post", () => {
  const move = createGroundMovement(bounds, walkableBoundary, [], signPosts);
  for (const p of signPosts) {
    expect(insideRing(p.x, p.z, walkableBoundary)).toBe(true);
    expect(buildings.some(b => insideRing(p.x, p.z, b.points))).toBe(false);
    for (const road of roads) {
      for (let i = 1; i < road.points.length; i++) {
        expect(distanceToEdge(p, road.points[i - 1], road.points[i])).toBeGreaterThan(road.width / 2 + p.radius);
      }
    }
    const blocked = move({ x: p.x - 1.5, z: p.z }, 3, 0);
    expect(blocked.x).toBeLessThan(p.x - p.radius);
  }
});
