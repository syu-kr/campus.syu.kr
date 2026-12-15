import { expect, it } from "vitest";
import { buildings, type Building } from "./mapData";
import { groupBuildings, markerSize } from "./markerGroups";

it.each([0.02, 0.5, 1, 2, 4, 8])("separates pin rectangles and keeps every building reachable at scale %s", scale => {
  const project = (b: Building) => ({
    x: Math.round((Number(b.lng) - 127.1055) * 44_000 * scale),
    y: Math.round((37.643 - Number(b.lat)) * 55_500 * scale),
  });
  const groups = groupBuildings(buildings, project);
  if (scale === 1) expect(groups.length).toBeLessThan(buildings.length);
  expect(groups.flat().map(b => b.id).sort()).toEqual(buildings.map(b => b.id).sort());
  groups.forEach(([anchor], index) => {
    const point = project(anchor);
    for (const [other] of groups.slice(index + 1)) {
      const next = project(other);
      expect(Math.abs(point.x - next.x) >= markerSize.width ||
        Math.abs(point.y - next.y) >= markerSize.height).toBe(true);
    }
  });
});

it("anchors a group at the selected building, even with identical coordinates", () => {
  const selected = buildings.at(-1)!;
  const groups = groupBuildings(buildings, () => ({ x: 4, y: 4 }), selected.id);
  expect(groups).toHaveLength(1);
  expect(groups[0][0]).toBe(selected);
  expect(groups[0]).toHaveLength(buildings.length);
});
