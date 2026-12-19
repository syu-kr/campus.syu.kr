import { describe, expect, it } from "vitest";
import { academicEntrances, samuelFrontWalk } from "./academicEntrances";
import { woodshopApproach } from "./animalLabEntrance";
import { moveOnCampus } from "./campusGround";
import { landmarks, type WorldPoint } from "./campusWorld";
import { educationCornerWalk, lifelongEntrance } from "./educationEntrances";
import { insideRing } from "./groundMovement";
import { workyardShed } from "./greenhouseGeometry";
import { scienceOneEntrance, scienceOneTerraceWalk } from "./scienceOneEntrance";
import { artDesignEntrance, artDesignFrontWalk, artDesignStairApproach } from "./surveyedEntrances";
import { outdoorPaths } from "./walkOutdoor";
import { walkingGroundHeight } from "./walkSurface";
import { terrainHeight } from "./terrain";

const trackWalk = outdoorPaths.S7.points.map(([x, z]) => ({ x, z }));
const routes = [
  ["S0 Samuel frontage", samuelFrontWalk, 0.046],
  ["S7 track edge", trackWalk, 0.05],
  ["S11 workyard", woodshopApproach, null],
  ["S12 Art and Design forecourt", artDesignFrontWalk, 0.043],
  ["S13 Science 1 terrace", scienceOneTerraceWalk, 1.207],
  ["S14 education corner", educationCornerWalk, 0.13],
] as const;

function walk(points: readonly WorldPoint[]) {
  let at = points[0];
  for (const target of points.slice(1)) {
    at = moveOnCampus(at, target.x - at.x, target.z - at.z);
    expect(Math.hypot(at.x - target.x, at.z - target.z)).toBeLessThan(0.005);
  }
}

describe("outdoor route clearances", () => {
  it.each(routes)("keeps %s on the paving in both directions", (_, points, grade) => {
    walk(points);
    walk([...points].reverse());
    for (const [i, b] of points.slice(1).entries()) {
      const a = points[i], dx = b.x - a.x, dz = b.z - a.z;
      const length = Math.hypot(dx, dz);
      // A trunk or railing can miss the centre line while still catching a walker.
      for (const side of [-0.4, 0.4]) {
        const shift = (p: WorldPoint) => ({ x: p.x - dz * side / length, z: p.z + dx * side / length });
        walk([shift(a), shift(b), shift(a)]);
      }
      for (let j = 0, n = Math.ceil(length / 0.5); j < n; j++) {
        const t = (j + 0.5) / n, x = a.x + t * dx, z = a.z + t * dz;
        const height = walkingGroundHeight(x, z) - terrainHeight(x, z);
        if (grade !== null) expect(height).toBeCloseTo(grade, 4);
        else {
          expect(insideRing(x, z, workyardShed.points)).toBe(false);
          expect(height).toBeGreaterThan(0);
        }
      }
    }
  });

  it("joins the cross paths and the ramp without stepping through their sides", () => {
    const samuel = academicEntrances.samuel.approach;
    walk([samuelFrontWalk[2], academicEntrances.samuel.site.point(0, -4.15), ...samuel.slice(1)]);
    expect(woodshopApproach.at(-1)).toEqual(landmarks.woodshop);
    walk([artDesignFrontWalk[1], ...artDesignEntrance.approach]);
    walk([...artDesignFrontWalk, ...artDesignStairApproach.slice(2)]);
    walk([...scienceOneEntrance.approach.slice(0, 5), scienceOneTerraceWalk[0],
      scienceOneTerraceWalk[1], ...scienceOneEntrance.approach.slice(5)]);
    walk([lifelongEntrance.start, lifelongEntrance.approach[0], { x: 43.8, z: 521.8 }, ...educationCornerWalk]);
  });
});
