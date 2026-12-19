import { describe, expect, it } from "vitest";
import { pavingAlong } from "./pavementFinish";
import { packSceneBuffers } from "./sceneBuffers";
import { makeSurfaceTile, surfaceSize } from "./surfaceTile";
import { WorldMesh } from "./worldMesh";

describe("campus surface detail", () => {
  it("packs four repeatable masks in a power-of-two WebGL 1 texture", () => {
    const bytes = makeSurfaceTile();
    expect(surfaceSize & (surfaceSize - 1)).toBe(0);
    expect(bytes.byteLength).toBe(surfaceSize ** 2 * 4);
    expect(bytes.byteLength).toBeLessThanOrEqual(65536);
    const copy = makeSurfaceTile();
    expect(bytes.every((v, i) => v === copy[i])).toBe(true);
    for (let channel = 0; channel < 4; channel++) {
      const mask = bytes.filter((_, i) => i % 4 === channel);
      const mean = mask.reduce((sum, value) => sum + value, 0) / mask.length;
      expect(Math.abs(mean - 128)).toBeLessThan(20);
      expect(new Set(mask).size).toBeGreaterThan(90);
    }
  });

  it("offsets the vertical mortar joints by half a brick between courses", () => {
    const pixels = makeSurfaceTile();
    const mortar = (x: number, y: number) => pixels[4 * (y * surfaceSize + x) + 2];
    for (let row = 0; row < 8; row++) {
      for (let x = 16 * (row % 2); x < surfaceSize; x += 32) {
        expect(mortar(x, row * 16 + 7)).toBeGreaterThan(155);
        expect(mortar(x + 1, row * 16 + 7)).toBeGreaterThan(155);
      }
    }
  });

  it("separates surfaces without changing a marked path or the following solid", () => {
    const mesh = new WorldMesh();
    mesh.batch("solid");
    const face = () => mesh.quad([0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0], 0x708471);
    const brick = pavingAlong("brick", { x: 1, z: 2 });
    mesh.withFinish("walls", () => {
      face();
      mesh.withPaving(brick, face);
      mesh.withFinish("greenery", face);
      face();
    });
    face();
    const { ranges } = packSceneBuffers(mesh.finish());
    expect(ranges.map(r => r.finish ?? r.paving)).toEqual(["walls", brick, "greenery", "walls", undefined]);
    expect(ranges.every(r => r.count === 6)).toBe(true);
  });
});
