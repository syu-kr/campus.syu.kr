import { describe, expect, it } from "vitest";
import { drawSidewalks, sidewalkHeight } from "./sidewalks";
import { terrainHeight } from "./terrain";
import { WorldMesh } from "./worldMesh";

const mesh = new WorldMesh();
drawSidewalks(mesh);
const { positions } = mesh.finish();

function meshTop(x: number, z: number) {
  let height = -Infinity;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.subarray(i, i + 9);
    const det = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    if (Math.abs(det) < 1e-6) continue;
    const u = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / det;
    const v = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / det;
    if (u >= 0 && v >= 0 && u + v <= 1) height = Math.max(height, ay + u * (by - ay) + v * (cy - ay));
  }
  return height;
}

describe("street and sidewalk levels", () => {
  it("keeps both avenue sidewalks above the asphalt while preserving side-road openings", () => {
    expect(sidewalkHeight(-120, 318.5)).toBeCloseTo(0.15);
    expect(sidewalkHeight(-116.1, 320.6)).toBe(0);
    expect(sidewalkHeight(-112, 322.5)).toBeCloseTo(0.15);
    for (const [x, z] of [[5.7, 60], [-120, 318.5], [-112, 322.5]]) {
      expect(meshTop(x, z) - terrainHeight(x, z) - 0.023).toBeCloseTo(0.15, 2);
    }
    expect(sidewalkHeight(-3, 151.8)).toBe(0); // OSM way 968368444 joins from the east.
    expect(meshTop(-3, 151.8)).toBe(-Infinity);
    expect(sidewalkHeight(-675, 316.8)).toBe(0); // Lakeside hiking path has no added kerb.
  });

  it("aligns the actual sidewalk mesh, approach ramps and walking height at the library crossing", () => {
    for (const [x, z, expected] of [[-119.07, 513.51, 0.15], [-118.57, 512.09, 0.088], [-117.73, 509.74, 0],
      [-132.6, 507.2, 0.085], [-132, 504.9, 0]]) {
      const height = sidewalkHeight(x, z);
      expect(height).toBeCloseTo(expected, 2);
      expect(meshTop(x, z) - terrainHeight(x, z) - 0.023).toBeCloseTo(height, 2);
    }
  });

  it("raises Daniel Hall's roadside pavers without lifting the neighboring carriageway", () => {
    const walk = { x: 70.65, z: 442.3 };
    expect(sidewalkHeight(walk.x, walk.z)).toBeCloseTo(0.15);
    expect(meshTop(walk.x, walk.z) - terrainHeight(walk.x, walk.z) - 0.023).toBeCloseTo(0.15, 2);
    expect(sidewalkHeight(74.9, 442.3)).toBe(0);
  });
});
