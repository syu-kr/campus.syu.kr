import { describe, expect, it } from "vitest";
import { artDesignBodyHeight, artDesignBuilding } from "./artDesignGeometry";
import { drawSupplementBuilding } from "./buildingsSupplement";
import { buildings, type WorldPoint } from "./campusWorld";
import { moveOnCampus } from "./campusGround";
import { insideRing } from "./groundMovement";
import { artDesignEastEntrance, artDesignEntrance, artDesignStairApproach, artDesignWestEntrance, greenhouseEntrance, greenhouseStairApproach,
  drawSportsBuilding, sportsBuilding, sportsEntrance, sportsRampApproach, surveyedEntranceLabels } from "./surveyedEntrances";
import { walkingGroundHeight } from "./walkSurface";
import { terrainHeight } from "./terrain";
import { WorldMesh } from "./worldMesh";

function walk(route: WorldPoint[]) {
  let position = route[0];
  const heights: number[] = [];
  for (const end of route.slice(1)) {
    const dx = end.x - position.x, dz = end.z - position.z;
    const samples = Math.ceil(Math.hypot(dx, dz) / 0.09);
    for (let i = 0; i < samples; i++) {
      position = moveOnCampus(position, dx / samples, dz / samples);
      heights.push(walkingGroundHeight(position.x, position.z) - terrainHeight(position.x, position.z));
    }
    expect(Math.hypot(position.x - end.x, position.z - end.z)).toBeLessThan(0.015);
  }
  return heights;
}

describe("photographed exterior routes to the gym, greenhouse and Art & Design Hall", () => {
  it.each([
    { route: sportsEntrance.approach, id: 1535572116, steps: 8, top: 1.203 },
    { route: greenhouseStairApproach, id: 1535572122, steps: 6, top: 0.895 },
    { route: artDesignStairApproach, id: 382309965, steps: 3, top: 0.463 },
    { route: artDesignEastEntrance.approach, id: 382309965, steps: 3, top: 0.433 },
    { route: artDesignWestEntrance.approach, id: 382309965, steps: 2, top: 0.303 },
  ])("walks up the visible treads and reaches the exterior of way $id", ({ route, id, steps, top }) => {
    const heights = walk(route);
    expect(heights.filter((y, i) => i > 0 && y - heights[i - 1] > 0.10)).toHaveLength(steps);
    expect(heights.at(-1)).toBeCloseTo(top);
    const door = route[route.length - 1];
    expect(insideRing(door.x, door.z, buildings.find(b => b.id === id)!.points)).toBe(false);
  });

  it("enters the low ramp mouth beside the gym stairs and turns back onto the door landing", () => {
    const heights = walk(sportsRampApproach);
    expect(heights.at(-1)).toBeCloseTo(1.203);
    expect(heights.every((y, i) => i === 0 || Math.abs(y - heights[i - 1]) < 0.09)).toBe(true);
  });

  it.each([
    { entrance: greenhouseEntrance, stair: greenhouseStairApproach, top: 0.895 },
    { entrance: artDesignEntrance, stair: artDesignStairApproach, top: 0.463 },
  ])("joins the exterior ramp to the same door as the stairs", ({ entrance, stair, top }) => {
    const { approach, door } = entrance;
    expect(door).toEqual(stair.at(-1));
    const heights = walk(approach);
    expect(heights.at(-1)).toBeCloseTo(top);
    expect(heights.every((y, i) => i === 0 || Math.abs(y - heights[i - 1]) < 0.09)).toBe(true);
    expect(walk(approach.slice().reverse()).at(-1)).toBeLessThan(0.08);
  });

  it("keeps the broad gym landing level across the crossfall in the parking court", () => {
    const {door, doorYaw} = sportsEntrance;
    const height = walkingGroundHeight(door.x, door.z);
    for (const offset of [-12, -4, 4, 12]) {
      const x = door.x + offset * Math.cos(doorYaw);
      const z = door.z - offset * Math.sin(doorYaw);
      expect(walkingGroundHeight(x, z)).toBeCloseTo(height, 5);
    }
  });

  it("renders the surveyed gym with a lower flat roof at both ends of the barrel vault", () => {
    expect(buildings.find(({ id }) => id === sportsBuilding.id)?.points).toEqual(sportsBuilding.points);
    const mesh = new WorldMesh();
    drawSportsBuilding(mesh);
    const { positions } = mesh.finish();
    const { door, doorYaw } = sportsEntrance;
    const x = door.x + 0.53 * Math.sin(doorYaw), z = door.z + 0.53 * Math.cos(doorYaw);
    const roofs = positions.filter((_, i) => i % 3 === 1);
    expect(Math.max(...roofs) - terrainHeight(x, z)).toBeCloseTo(13.15, 2);
    for (const side of [[-20, -1], [12, -1], [-20, 59], [12, 59]]) {
      const [u, v] = side;
      expect(insideRing(x + u * Math.cos(doorYaw) + v * Math.sin(doorYaw),
        z - u * Math.sin(doorYaw) + v * Math.cos(doorYaw), sportsBuilding.points)).toBe(true);
    }
    expect(insideRing(door.x, door.z, sportsBuilding.points)).toBe(false);
  });
});

it("stacks both Art & Design Hall names between the window lintel and the parapet", () => {
  const ko = surveyedEntranceLabels.find(({ text }) => text === "아트&디자인관")!;
  const en = surveyedEntranceLabels.find(({ text }) => text === "Art & Design Hall")!;
  expect(en.center[0]).toBeCloseTo(ko.center[0]);
  expect(en.center[2]).toBeCloseTo(ko.center[2]);
  expect(en.center[1] - en.height / 2).toBeGreaterThan(8.67 + 1.62);
  expect(en.center[1] + en.height / 2).toBeLessThan(ko.center[1] - ko.height / 2);
  expect(ko.center[1] + ko.height / 2).toBeLessThan(artDesignBodyHeight - 0.105);
});

it("draws the Art & Design Hall roof and two distinct rooftop rooms at their model heights", () => {
  const mesh = new WorldMesh();
  mesh.batch("solid", artDesignBuilding.points[0]);
  expect(drawSupplementBuilding(mesh, { ...artDesignBuilding, name: "" })).toBe(true);
  const { positions } = mesh.finish();
  const heights = positions.filter((_, i) => i % 3 === 1);
  const roofRoomXs = positions.filter((_, i) => i % 3 === 0 && Math.abs(positions[i + 1] - artDesignBuilding.height) < 0.01);
  expect(heights.some(height => Math.abs(height - artDesignBodyHeight) < 0.01)).toBe(true);
  expect(Math.max(...heights)).toBeCloseTo(artDesignBuilding.height);
  expect(Math.min(...roofRoomXs)).toBeLessThan(-117);
  expect(Math.max(...roofRoomXs)).toBeGreaterThan(-105);
  // Two upper rows, each with four framed windows flanking each side
  // of the central bay. Every lintel contributes two unique upper corners.
  for (const h of [5.15 + 1.62, 8.67 + 1.62]) {
    const corners = positions.filter((_, i) => i % 3 === 0 && Math.abs(positions[i + 1] - h) < 0.001);
    expect(new Set(corners).size).toBe(16);
  }
});
