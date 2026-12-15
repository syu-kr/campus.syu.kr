import type { Building } from "./mapData";

export const markerSize = { width: 40, height: 48 };
const gap = 4;
type Point = { x: number; y: number };

// Keep anchors at real building coordinates. Moving a cluster to its centroid
// could create a new collision with a neighbouring pin.
export function groupBuildings(
  buildings: Building[],
  project: (building: Building) => Point,
  selectedId?: string,
) {
  const selected = buildings.find(building => building.id === selectedId);
  const ordered = selected
    ? [selected, ...buildings.filter(building => building !== selected)]
    : buildings;
  const groups: { anchor: Point; members: Building[] }[] = [];
  for (const building of ordered) {
    const point = project(building);
    let closest: Building[] | undefined;
    let distance = Infinity;
    for (const { anchor, members } of groups) {
      const dx = Math.abs(anchor.x - point.x);
      const dy = Math.abs(anchor.y - point.y);
      if (dx >= markerSize.width + gap || dy >= markerSize.height + gap) continue;
      const squared = dx * dx + dy * dy;
      if (squared < distance) {
        closest = members;
        distance = squared;
      }
    }
    if (closest) closest.push(building);
    else groups.push({ anchor: point, members: [building] });
  }
  return groups.map(group => group.members);
}
