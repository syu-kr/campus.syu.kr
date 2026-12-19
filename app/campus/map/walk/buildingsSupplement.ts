import type { WorldPoint } from "./campusWorld";
import { childcareBuildingRoofs } from "./childcareEntrances";
import { counselingBuildingRoof } from "./counselingEntrance";
import { greenhouseGrowingRange, greenhouseRearAddition, scienceOneServiceShed, workyardShed } from "./greenhouseGeometry";
import { perimeterResidences } from "./perimeterResidences";

export { drawSupplementBuilding, drawSupplementDetails } from "./buildingAppearances";

// Supplemental application IDs are distinct from OSM way IDs. See DATA.md for sources.
export type CampusExterior = { id: number; name: string; height: number; points: WorldPoint[] };
type Roof = CampusExterior & { version: number; sourceId: string | null };
const point = ([x, z]: number[]): WorldPoint => ({ x, z });

// The adjacent green roof is separated from the northernmost arch in the school
// aerial photo and the VWorld geometry dated 2026-11-06. Keep the OSM way ID.
export const northGreenhouseNeighbor = {
  id: 382309985,
  height: 7.7,
  points: [[-58.01,725.15],[-57.50,719.34],[-58.25,719.32],[-57.81,714.09],
    [-66.66,713.41],[-66.70,714.28],[-69.80,713.92],[-70.65,721.18],
    [-69.52,721.19],[-69.96,725.98],[-66.82,726.24],[-66.68,725.22],
    [-62.97,725.47],[-62.71,724.70]].map(point),
};

// Three CC BY 4.0 outlines from Qian Shi et al., East Asian Buildings (2023),
// https://zenodo.org/records/8174931 via Overture Maps, release 2026-11-18.0.
// Buildings collection © Overture Maps Foundation, ODbL 1.0:
// https://docs.overturemaps.org/attribution/#buildings
// The source IDs preserve the original Overture features. The fitted roofs
// now share the VWorld returns and street-view portal axes used by the façades.
const [arumRoof, daeumRoof] = childcareBuildingRoofs;
export const supplementalBuildings: Roof[] = [
  { ...arumRoof, version: 2, name: "어린이집(아름동) 일대", sourceId: "aeb2b778-476f-45f2-b9de-61d44d9fc13c" },
  { ...counselingBuildingRoof, version: 2, name: "", sourceId: "d76ab3f8-78d4-4285-a5ee-2979433eecc8" },
  { ...daeumRoof, version: 2, name: "", sourceId: "004cac02-277c-478f-8aa8-2652a8035a40" },
  // VWorld GIS building information dated 2026-11-06. The school's No. 29
  // map pin and lodging photograph identify the northwestern block.
  { id: 8000000004, version: 0, sourceId: null, name: "식품영양학과 실습실", height: 8.1,
    points: [[47.19,578.98],[39.86,588.32],[48.97,595.14],[52.31,590.96],
      [53.41,591.68],[56.28,587.51],[55.34,586.74],[56.28,585.73]].map(point) },
  // The VWorld GIS building polygon beneath the school pin matches the roof by
  // the work yard. Its public layer reports a height of 5.5 m (2026-11-06).
  { id: 8000000005, version: 0, sourceId: null, name: "목공실습실 일대", height: 5.5,
    points: [[-69.16,703.44],[-68.19,692.26],[-85.61,690.10],[-87.05,702.11],[-72.88,703.97],[-72.85,703.09]].map(point) },
  // Four VWorld outlines match the parallel arches in the school's September
  // 2026 aerial photo. The first is a registered single-storey greenhouse.
  // The arches' heights are estimates.
  { id: 8000000006, version: 0, sourceId: null, name: "", height: 3.1,
    points: [[-33.41,689.88],[-32.23,682.26],[-52.53,679.37],[-53.55,687.34]].map(point) },
  { id: 8000000007, version: 0, sourceId: null, name: "", height: 3.1,
    points: [[-53.46,690.76],[-54.12,698.46],[-29.33,700.5],[-28.53,693.2]].map(point) },
  { id: 8000000010, version: 0, sourceId: null, name: "", height: 3.1,
    points: [[-53.91,702.45],[-54.62,708.85],[-29.76,711.17],[-29.39,704.4]].map(point) },
  { id: 8000000011, version: 0, sourceId: null, name: "", height: 3.1,
    points: [[-54.83,711.98],[-55.10,718.47],[-38.00,719.79],[-37.65,713.02]].map(point) },
  ...perimeterResidences,
  { ...greenhouseGrowingRange, version: 0, sourceId: null },
  { ...greenhouseRearAddition, version: 0, sourceId: null },
  { ...workyardShed, version: 0, sourceId: null },
  { ...scienceOneServiceShed, version: 0, sourceId: null },
];
