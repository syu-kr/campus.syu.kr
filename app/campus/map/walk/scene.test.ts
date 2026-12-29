import { beforeAll, describe, expect, it } from "vitest";
import { buildings, entranceView, greenery, landmarks } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { lakeTrailFinish } from "./lakePaving";
import { reflectionHeights } from "./canopyHeights";
import { createScene } from "./scene";
import { encodeScenePositions, interleaveSceneColors, packSceneBuffers } from "./sceneBuffers";
import { pavingAlong } from "./pavementFinish";
import { terrainHeight } from "./terrain";
import { ringArea, triangulate, type Vertex, WorldMesh } from "./worldMesh";

describe("mapped campus scene", () => {
  it("shares only matching vertices and keeps material and triangle order", () => {
    const mesh = new WorldMesh();
    const asphalt = pavingAlong("asphalt", { x: 0, z: 0 });
    const p: Vertex = [0, 0, 0], q: Vertex = [0, 0, 1], r: Vertex = [1, 0, 1], s: Vertex = [1, 0, 0];
    mesh.batch("ground");
    mesh.withPaving(asphalt, () => {
      mesh.painted(p, q, r, [0x808080, 0x808080, 0x808080]);
      mesh.painted(p, r, s, [0x808080, 0xffffff, 0x808080]);
    });
    mesh.painted(p, q, r, [0x808080, 0x808080, 0x808080]);
    mesh.batch("solid");
    mesh.painted(p, q, r, [0xffffff, 0xffffff, 0xffffff]);
    const packed = packSceneBuffers(mesh.finish());
    expect(Array.from(packed.indices)).toEqual([0, 1, 2, 0, 3, 4]);
    expect(packed.ranges.map(({ start, count, elementOffset, paving }) => ({ start, count, elementOffset, paving }))).toEqual([
      { start: 0, count: 6, elementOffset: 0, paving: asphalt },
      { start: 5, count: 3, elementOffset: undefined, paving: undefined },
      { start: 8, count: 3, elementOffset: undefined, paving: undefined },
    ]);
    expect(Array.from(packed.positions.slice(6, 12))).toEqual([...r, ...r]);
    expect(Array.from(packed.colors.slice(6, 12))).toEqual([128, 128, 128, 255, 255, 255]);
  });

  it("reuses identical indexed vertices across material changes within the same page", () => {
    const mesh = new WorldMesh();
    mesh.batch("ground");
    const quad = () => mesh.quad([0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0], 0x808080);
    // The larger run sets the hash capacity. The second material uses the same corners.
    mesh.withPaving(pavingAlong("asphalt", { x: 0, z: 0 }), () => { quad(); quad(); });
    quad();
    const packed = packSceneBuffers(mesh.finish());
    expect(packed.ranges).toHaveLength(2);
    expect(packed.positions).toHaveLength(12);
    expect(packed.ranges[1].elementOffset).toBe(12);
    expect(packed.indices.slice(12)).toEqual(packed.indices.slice(0, 6));
  });

  it("keeps distant geometry precise on a compact page of its own", () => {
    const mesh = new WorldMesh();
    // Keep the two nearby quads in separate 96 m culling cells.
    for (const x of [0, -1300, 128]) {
      mesh.batch("solid", { x, z: 400 });
      mesh.quad([x, 0, 400], [x, 0, 401], [x + 1, 0, 401], [x + 1, 0, 400], 0x808080);
    }
    const { positions, ranges, indices } = packSceneBuffers(mesh.finish());
    const { pages, low } = encodeScenePositions(positions, ranges);
    expect(ranges.map(r => r.vertexBase)).toEqual([0, 4, 8]);
    expect([...pages.values()].map(({ offset, bytes }) => [offset, bytes])).toEqual([
      [0, 1], [4, 1], [8, 1],
    ]);
    expect(low.byteLength).toBe(12);
    expect(indices.slice(0, 6)).toEqual(indices.slice(12));
  });

  it("uses the full local grid and widens if rounding crosses a page boundary", () => {
    const ranges = [{ layer: "solid" as const, x: 0, z: 0, radius: 1, start: 0, count: 3, vertexBase: 0 }];
    const positions = new Float32Array([-128, -16, -128, 0, 0, 0, 128 - 1 / 2048, 16 - 1 / 8192, 128 - 1 / 2048]);
    const { high, low } = encodeScenePositions(positions, ranges);
    expect([...high]).toEqual([-32768, -32768, -32768, 0, 0, 0, 32767, 32767, 32767]);
    expect([...low]).toEqual([0, 0, 255]);
    for (const [axis, limit] of [128, 16, 128].entries()) {
      const wide = positions.slice();
      wide[6 + axis] = limit - 0.00001;
      expect(encodeScenePositions(wide, ranges).low.byteLength).toBe(9);
    }
    positions.fill(4096);
    expect(() => encodeScenePositions(positions, ranges)).toThrow(RangeError);
  });

  it("starts a fresh index page after an oversized unindexed solid", () => {
    const counts = [6, 65538, 6, 3];
    const size = counts.reduce((a, b) => a + b);
    const positions = Float32Array.from({ length: size * 3 }, (_, i) => i);
    const colors = new Uint8Array(positions.length);
    let start = 0;
    const ranges = counts.map(count => {
      const range = { layer: "solid" as const, x: 0, z: 0, radius: 1, start, count };
      start += count;
      return range;
    });
    const packed = packSceneBuffers({ positions, colors, ranges });
    expect(packed.ranges.map(r => r.vertexBase)).toEqual([0, 0, 65544, 65544]);
    expect(packed.ranges.map(r => r.elementOffset)).toEqual([0, undefined, 6, undefined]);
    expect(Array.from(packed.indices)).toEqual([0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5]);
  });

  it("reserves byte 255 for restart and aligns shorts after odd byte runs", () => {
    const counts = [255, 258, 9, 258];
    // Fit a single position page so only the element width changes.
    const positions = Float32Array.from({ length: 780 * 3 }, (_, i) => i % 3 === 0 ? i / 12 : 0);
    let start = 0;
    const ranges = counts.map(count => {
      const range = { layer: "solid" as const, x: 0, z: 0, radius: 1, start, count };
      start += count;
      return range;
    });
    const packed = packSceneBuffers({ positions, colors: new Uint8Array(positions.length), ranges });
    expect(packed.ranges.map(r => r.byteBase)).toEqual([0, undefined, 513, undefined]);
    expect(packed.ranges.map(r => r.elementOffset)).toEqual([0, 256, 772, 782]);
    expect(packed.indices[254]).toBe(254);
    expect(new Uint16Array(packed.indices.buffer, 782, 258)[257]).toBe(779);
  });

  it("keeps painted road markings above the paving finish without changing the vertex layout", () => {
    const mesh = new WorldMesh();
    const asphalt = pavingAlong("asphalt", { x: 0, z: 0 });
    mesh.batch("solid");
    mesh.withPaving(asphalt, () => mesh.quad([0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0], 0x808080));
    mesh.quad([0, 0.01, 0], [0, 0.01, 1], [1, 0.01, 1], [1, 0.01, 0], 0xffffff);
    const { positions, colors, ranges } = mesh.finish();
    expect(ranges.map(({ start, count, paving }) => ({ start, count, paving }))).toEqual([
      { start: 0, count: 6, paving: asphalt }, { start: 6, count: 6, paving: undefined },
    ]);
    expect(positions.byteLength + colors.byteLength).toBe(12 * 15);
  });

  it("skips triangles with coincident vertices and keeps a visible vertical face", () => {
    const mesh = new WorldMesh();
    mesh.batch("solid");
    mesh.triangle([0, 0, 0], [0, 1, 0], [0, 1, 0], 0x999999);
    mesh.triangle([0, 0, 0], [0, 1, 0], [0, 1, 1], 0x999999);
    const { positions, ranges } = mesh.finish();
    expect(positions.length).toBe(9);
    expect(ranges).toHaveLength(1);
    expect(ranges[0].count).toBe(3);
  });

  it("closes a six-sided post with four upward triangles covering the entire rim", () => {
    const mesh = new WorldMesh();
    mesh.batch("solid");
    mesh.column([0, 0, 0], [1, 3, 2], 2, 1, 0xeeeeee);
    const { positions } = mesh.finish();
    const capAreas: number[] = [];
    for (let i = 0; i < positions.length; i += 9) {
      if ([1, 4, 7].every(offset => positions[i + offset] === 3)) {
        capAreas.push(ringArea([0, 3, 6].map(offset => ({ x: positions[i + offset], z: positions[i + offset + 2] }))));
      }
    }
    expect(capAreas).toHaveLength(4);
    expect(capAreas.every(area => area < 0)).toBe(true);
    expect(-capAreas.reduce((sum, area) => sum + area, 0)).toBeCloseTo(3 * Math.sqrt(3) / 2);
  });

  it("triangulates the entire mapped area, including the notches of both landmark buildings", () => {
    for (const feature of [...buildings, ...greenery]) {
      const area = triangulate(feature.points).reduce((sum, triangle) => sum + Math.abs(ringArea(triangle)), 0);
      expect(area).toBeCloseTo(Math.abs(ringArea(feature.points)), 4);
    }
  });
});

const localWindowsSceneTimeout = process.platform === "win32" && !process.env.CI ? 20_000 : undefined;

describe("full campus scene", () => {
  let scene: ReturnType<typeof createScene>;
  let packedScene: ReturnType<typeof packSceneBuffers> | undefined;

  beforeAll(() => {
    scene = createScene();
  }, localWindowsSceneTimeout);

  function getPackedScene() {
    // Packing compacts both arrays in place. Keep the shared geometry intact in any test order.
    return packedScene ??= packSceneBuffers({
      ...scene, positions: scene.positions.slice(), colors: scene.colors.slice(),
    });
  }

  it("covers the spawn point and crossings with asphalt and keeps the trail outside the lake", () => {
    const { positions, colors, ranges } = scene;
    expect(positions.length % 9).toBe(0);
    expect(positions.length).toBe(colors.length);
    expect(positions.every(Number.isFinite)).toBe(true);
    expect(ranges.reduce((sum, r) => sum + r.count, 0)).toBe(positions.length / 3);
    const asphalt = ranges.filter(r => r.layer === "ground" || r.layer === "terrain").flatMap(range =>
      Array.from({ length: range.count / 3 }, (_, i) => (range.start + i * 3) * 3)
        .filter(i => Math.abs(positions[i + 1] - terrainHeight(positions[i], positions[i + 2]) - 0.023) < 0.0001)
        .map(i => [i, i + 3, i + 6].map(j => ({ x: positions[j], z: positions[j + 2] }))));
    for (const p of [landmarks.gate, entranceView]) {
      expect(asphalt.some(triangle => insideRing(p.x, p.z, triangle))).toBe(true);
    }
    // Verify the ends of the stripes as well as the middle of the lane.
    // Walking alone also passes when a zebra ends on grass.
    const paved: { x: number; z: number }[][] = [];
    const asphaltPattern = pavingAlong("asphalt", landmarks.gate).pattern;
    for (const range of ranges) {
      if (range.paving?.pattern !== asphaltPattern || (range.layer !== "ground" && range.layer !== "terrain")) continue;
      for (let i = range.start * 3; i < (range.start + range.count) * 3; i += 9) {
        paved.push([i, i + 3, i + 6].map(j => ({ x: positions[j], z: positions[j + 2] })));
      }
    }
    for (const [x, z, yaw, half] of [
      [-143.8, 410.5, 0.55, 4.2], [-138.3, 417.9, 0.51, 2.775],
      [-167.1, 395.6, -1.09, 1.65], [-136.2, 400.4, 1.12, 1.8],
      [-130.2, 402.8, 1.12, 2.775], [-133, 530.45, Math.atan2(-3.9, 11), 6.14],
    ]) {
      for (const u of [-half, 0, half]) {
        const px = x + u * Math.cos(yaw), pz = z - u * Math.sin(yaw);
        expect(paved.some(t => insideRing(px, pz, t)), `asphalt at ${px}, ${pz}`).toBe(true);
      }
    }
    const lake = greenery.find(area => area.kind === "water")!.points;
    const shore = ranges.filter(range => range.paving === lakeTrailFinish);
    expect(shore.length).toBeGreaterThan(0);
    for (const { start, count } of shore) {
      for (let i = start * 3; i < (start + count) * 3; i += 3) {
        expect(insideRing(positions[i], positions[i + 2], lake)).toBe(false);
      }
    }
  }, localWindowsSceneTimeout);

  it("reconstructs every original triangle and color from the packed draw ranges", () => {
    const { positions, colors, ranges } = scene;
    const originalBits = new Uint32Array(positions.buffer, positions.byteOffset, positions.length);
    const packed = getPackedScene();
    const bits = new Uint32Array(packed.positions.buffer, packed.positions.byteOffset, packed.positions.length);
    expect(packed.ranges).toHaveLength(ranges.length);
    expect(packed.ranges.some(r => r.vertexBase > 0)).toBe(true);
    // Reconstruct every submitted triangle, including ranges after culling
    // boundaries and unindexed markings that share a page with solids.
    for (const [i, batch] of packed.ranges.entries()) {
      const { vertexBase, byteBase, elementOffset, start, ...draw } = batch;
      expect({ ...draw, start: ranges[i].start }).toEqual(ranges[i]);
      const elements = elementOffset === undefined ? undefined : byteBase === undefined ?
        new Uint16Array(packed.indices.buffer, elementOffset, batch.count) :
        new Uint8Array(packed.indices.buffer, elementOffset, batch.count);
      for (let j = 0; j < batch.count; j++) {
        const v = elements ? (byteBase ?? vertexBase) + elements[j] : start + j;
        for (let k = 0; k < 3; k++) {
          const a = (ranges[i].start + j) * 3 + k, b = v * 3 + k;
          if (originalBits[a] !== bits[b] || colors[a] !== packed.colors[b]) {
            throw new Error(`Vertex mismatch in ${batch.layer} range ${i}, vertex ${j}`);
          }
        }
      }
    }
  }, localWindowsSceneTimeout);

  it("preserves encoded position precision and fits the mobile memory budget", () => {
    const packed = getPackedScene();
    const skyline = reflectionHeights(scene, buildings);
    // The label atlas draws two triangles per label, with XYZ and UV per vertex.
    const labelBytes = scene.labels.length * 6 * 5 * Float32Array.BYTES_PER_ELEMENT;
    const encoded = encodeScenePositions(packed.positions, packed.ranges);
    const { high, low, pages } = encoded;
    const { data, extraOffset } = interleaveSceneColors(packed.colors, encoded);
    expect(data.byteLength).toBe(low.byteLength + packed.colors.byteLength);
    expect(data.byteLength % Int16Array.BYTES_PER_ELEMENT).toBe(0);
    expect(new Set([...pages.values()].map(page => page.bytes))).toEqual(new Set([1, 3]));
    let offset = 0, extra = extraOffset, current = pages.get(0)!;
    for (let i = 0; i < packed.positions.length; i += 3) {
      const page = pages.get(i / 3);
      if (page) {
        expect(page.offset).toBe(offset);
        expect(extraOffset + page.offset - i / 3).toBe(extra);
        current = page;
      }
      const rgba = i / 3 * 4, a = data[rgba + 3];
      const decoded = current.bytes === 1 ? [
        current.x + high[i] * 8 + a % 8,
        current.y + high[i + 1] * 4 + Math.floor(a / 8) % 4,
        current.z + high[i + 2] * 8 + Math.floor(a / 32),
      ] : [high[i] * 256 + a, high[i + 1] * 256 + data[extra++], high[i + 2] * 256 + data[extra++]];
      for (let k = 0; k < 3; k++) {
        if (packed.colors[i + k] !== data[rgba + k]) throw new Error("Color mismatch at " + i);
        const scale = k === 1 ? 8192 : 2048;
        if (decoded[k] !== Math.round(packed.positions[i + k] * scale)) throw new Error("Position precision lost at " + i);
      }
      offset += current.bytes;
    }
    expect(offset).toBe(low.byteLength);
    expect(extra).toBe(data.byteLength);
    const geometryBytes = high.byteLength + data.byteLength + packed.indices.byteLength;
    expect(geometryBytes + labelBytes + skyline.byteLength).toBeLessThanOrEqual(8 * 1024 * 1024);
  }, localWindowsSceneTimeout);
});
