import { expect, it } from "vitest";
import { bounds, buildings, greenery, landmarks, roads, trees, walkableBoundary } from "./campusWorld";
import { moveOnCampus } from "./campusGround";
import { insideRing } from "./groundMovement";
import { centennialBuildingFootprint } from "./centennialEntrance";
import { westComplexBuildingFootprints } from "./westComplexEntrances";
import { diningBuildingFootprint, diningBuildingId, westMemorialBuildingId } from "./westBuildingGeometry";
import { scienceThreeBuildingFootprint } from "./scienceThreeEntrance";
import { counselingBuildingFootprint, counselingBuildingId } from "./counselingEntrance";
import { childcareBuildingFootprints } from "./childcareEntrances";
import { educationBuildingFootprint, educationBuildingId } from "./educationEntrances";
import { scienceTwoBuildingFootprints } from "./scienceTwoEntrance";
import { museumBuildingFootprint, museumBuildingId } from "./museumEntrance";

it("connects the pine avenue, roundabout and central campus at their mapped junctions", () => {
  const gateLane = roads.find(road => road.id === 1485896224)!;
  const avenue = roads.find(road => road.id === 1485896230)!;
  const circle = roads.find(road => road.id === 968368455)!;
  const northExit = roads.find(road => road.id === 968368470)!;
  expect(gateLane.points.at(-1)).toEqual(avenue.points[0]);
  expect(circle.points).toContainEqual(avenue.points.at(-1));
  expect(circle.points.at(-1)).toEqual(circle.points[0]);
  expect(circle.points).toContainEqual(northExit.points[0]);
  expect(roads.find(road => road.id === 1483392086)?.kind).toBe("crossing");
  expect(roads.find(road => road.id === 1483392086)?.points).toContainEqual(roads.find(road => road.id === 1483392076)?.points[2]);
  expect(roads.every(road => road.points.length >= 2 && road.width > 0)).toBe(true);
});

it("places the stops on open ground outside the mapped buildings", () => {
  const hall = buildings.find(building => building.id === 381133968)!;
  const library = buildings.find(building => building.id === 382309963)!;
  expect(insideRing(-184, 489, hall.points)).toBe(true);
  expect(insideRing(-76, 518, library.points)).toBe(true);
  expect(insideRing(-170, 655, buildings.find(b => b.id === 381133974)!.points)).toBe(true);
  const collisionRings = buildings.filter(({ id }) => id !== westMemorialBuildingId).map(building => {
    if (building.id === 381133968) return centennialBuildingFootprint.points;
    if (building.id === diningBuildingId) return diningBuildingFootprint.points;
    if (building.id === 382309978) return scienceThreeBuildingFootprint.points;
    if (building.id === museumBuildingId) return museumBuildingFootprint.points;
    if (building.id === counselingBuildingId) return counselingBuildingFootprint.points;
    if (building.id === educationBuildingId) return educationBuildingFootprint.points;
    return scienceTwoBuildingFootprints.get(building.id)?.points ?? childcareBuildingFootprints.get(building.id)?.points ?? building.points;
  });
  collisionRings.push(...westComplexBuildingFootprints.map(({ points }) => points));
  for (const [place, p] of Object.entries(landmarks)) {
    expect(insideRing(p.x, p.z, walkableBoundary), place).toBe(true);
    expect(collisionRings.some(ring => insideRing(p.x, p.z, ring)), place).toBe(false);
  }
  expect(insideRing(-180, 110, walkableBoundary)).toBe(false);
  expect(walkableBoundary.every(p => p.x >= bounds.minX && p.x <= bounds.maxX && p.z >= bounds.minZ && p.z <= bounds.maxZ)).toBe(true);
});

it("retains the surveyed buildings, road sections and mapped surfaces", () => {
  const mappedBuildings = buildings.filter(b => !("sourceId" in b));
  expect(new Set(mappedBuildings.map(b => b.id)).size).toBe(43);
  expect(new Set(roads.map(r => r.id)).size).toBe(51);
  // This trail enters the campus polygon twice. Joining the sections would draw a false shortcut.
  const trailSections = roads.filter(r => r.id === 1124331473);
  expect(trailSections).toHaveLength(2);
  expect(trailSections[0].points.at(-1)).not.toEqual(trailSections[1].points[0]);
  expect(greenery.filter(a => a.kind === "parking")).toHaveLength(10);
  expect(greenery.filter(a => a.kind === "emergency_parking")).toHaveLength(3);
  expect(greenery.find(a => a.id === 381053770)?.kind).toBe("water");
  expect(greenery.find(a => a.id === 1483392083)?.kind).toBe("fountain");
  expect(greenery.find(a => a.id === 1483392077)?.kind).toBe("sculpture");
});

it("allows a continuous walk from the main roundabout to the lakeside trail and western residences", () => {
  const campusLoop = [...roads.find(r => r.id === 968368474)!.points].reverse();
  const lakesideTrail = roads.find(r => r.id === 478968062)!.points;
  const trailhead = campusLoop.findIndex(p => p.x === lakesideTrail[0].x && p.z === lakesideTrail[0].z);
  const shore = lakesideTrail.findIndex(p => p.x === landmarks.lake.x && p.z === landmarks.lake.z);
  const westDormTurn = campusLoop.findIndex(p => p.x === -342.1 && p.z === 593.7);
  expect(trailhead).toBeGreaterThan(0);
  expect(shore).toBeGreaterThan(0);
  expect(westDormTurn).toBeGreaterThan(trailhead);
  const lakeRoute = [...campusLoop.slice(0, trailhead + 1), ...lakesideTrail.slice(1, shore + 1)];
  const dormRoute = [...campusLoop.slice(0, westDormTurn + 1), { x: -276, z: 604 }];
  for (const route of [lakeRoute, dormRoute]) {
    let position = route[0];
    for (const goal of route.slice(1)) {
      position = moveOnCampus(position, goal.x - position.x, goal.z - position.z);
      expect(Math.hypot(goal.x - position.x, goal.z - position.z)).toBeLessThan(0.005);
    }
  }
});

it("shows the neighboring schools and keeps their mapped grounds outside the campus walking area", () => {
  for (const [id, x, z] of [[1535572128, 168.3, 311.5], [382309982, 89.9, 193.6]]) {
    expect(insideRing(x, z, buildings.find(b => b.id === id)!.points)).toBe(true);
    expect(insideRing(x, z, walkableBoundary)).toBe(false);
  }
  expect(insideRing(170, 365, walkableBoundary)).toBe(true);
});

it("leaves room east of the first 100 metres of pine avenue and follows the campus edge to the west", () => {
  for (const north of [0, 25, 50, 80, 100, 115]) {
    expect(insideRing(32, north, walkableBoundary)).toBe(true);
    expect(insideRing(36, north, walkableBoundary)).toBe(false);
  }
  expect(insideRing(-17, 50, walkableBoundary)).toBe(false);
  expect(insideRing(-13, 50, walkableBoundary)).toBe(true);
  expect(insideRing(14, 150, walkableBoundary)).toBe(false);
});

it("keeps mapped vegetation and reconstructed trees separate", () => {
  expect(greenery.find(area => area.id === 8087204)?.kind).toBe("wood");
  expect(greenery.find(area => area.id === 381133969)?.kind).toBe("pitch");
  expect(trees.length).toBeGreaterThan(0);
  for (const tree of trees) {
    expect(insideRing(tree.x, tree.z, walkableBoundary)).toBe(true);
    expect(buildings.some(building => insideRing(tree.x, tree.z, building.points))).toBe(false);
  }
});
