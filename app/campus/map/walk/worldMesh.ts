import type { WorldPoint } from "./campusWorld";
import type { Paving } from "./pavementFinish";
import { drapeTerrain, terrainHeight } from "./terrain";

export type Vertex = [number, number, number];
export type Frame = (x: number, y: number, z: number) => Vertex;
export type MeshLayer = "sky" | "ground" | "terrain" | "shadow" | "terrainShadow" | "solid" | "stairwell" | "garage" | "theologyCourt" | "complexSunken";
type Finish = "greenery" | "walls" | "lawn" | "splitStone" | "screen";
type MeshRange = { finish?: Finish; layer: MeshLayer; start: number; count: number; x: number; z: number; radius: number; paving?: Paving };

export function frame(x: number, z: number, yaw = 0): Frame {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return (right, up, forward) => [x + right * c + forward * s, up, z - right * s + forward * c];
}

const turn = (a: WorldPoint, b: WorldPoint, c: WorldPoint) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
const sameVertex = (a: Vertex, b: Vertex) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

export function ringArea(points: readonly WorldPoint[]) {
  return points.reduce((sum, a, i) => {
    const b = points[(i + 1) % points.length];
    return sum + a.x * b.z - b.x * a.z;
  }, 0) / 2;
}

export function openRing(points: readonly WorldPoint[]) {
  const ring = points.filter((a, i) => {
    const b = points[(i + points.length - 1) % points.length];
    return a.x !== b.x || a.z !== b.z;
  });
  if (ringArea(ring) < 0) ring.reverse();
  return ring;
}

// Ear clipping keeps courtyards and notches in the silhouette of a simple footprint.
export function triangulate(points: readonly WorldPoint[]) {
  const ring = openRing(points);
  const triangles: [WorldPoint, WorldPoint, WorldPoint][] = [];
  for (let i = ring.length - 1; i >= 0 && ring.length > 2; i--) {
    const a = ring[(i + ring.length - 1) % ring.length], c = ring[(i + 1) % ring.length];
    if (Math.abs(turn(a, ring[i], c)) < 0.000001) ring.splice(i, 1);
  }
  while (ring.length >= 3) {
    let cut = false;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[(i + ring.length - 1) % ring.length], b = ring[i], c = ring[(i + 1) % ring.length];
      if (turn(a, b, c) <= 0 || ring.some(p => p !== a && p !== b && p !== c &&
        turn(a, b, p) >= -1e-7 && turn(b, c, p) >= -1e-7 && turn(c, a, p) >= -1e-7)) continue;
      triangles.push([a, c, b]);
      ring.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  return triangles;
}

type Batch = {
  positions: number[]; colors: number[]; minX: number; maxX: number; minZ: number; maxZ: number;
  runs: { start: number; paving?: Paving; finish?: Finish }[];
};

export class WorldMesh {
  private readonly layers = new Map<MeshLayer, Map<string, Batch>>();
  private active!: Batch;
  private surfaceLayer?: "ground" | "shadow";
  private baseHeight = 0;
  private paving?: Paving;

  private detail?: Finish;

  // Share a material across a draw range. No extra per-vertex UVs.
  withFinish<T>(finish: Finish, draw: () => T): T {
    const previous = this.detail;
    this.detail = finish;
    try { return draw(); } finally { this.detail = previous; }
  }

  withPaving(paving: Paving, draw: () => void) {
    const previous = this.paving;
    this.paving = paving;
    try { draw(); } finally { this.paving = previous; }
  }

  batch(layer: MeshLayer, point?: WorldPoint) {
    this.surfaceLayer = layer === "ground" || layer === "shadow" ? layer : undefined;
    this.baseHeight = (layer === "solid" || layer === "stairwell" || layer === "garage" ||
      layer === "theologyCourt" || layer === "complexSunken") && point
      ? terrainHeight(point.x, point.z) : 0;
    this.active = this.group(layer, point);
  }

  private group(layer: MeshLayer, point?: WorldPoint) {
    let groups = this.layers.get(layer);
    if (!groups) this.layers.set(layer, groups = new Map());
    const key = point ? `${Math.floor(point.x / 96)},${Math.floor(point.z / 96)}` : "";
    let group = groups.get(key);
    if (!group) {
      group = { positions: [], colors: [], runs: [], minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
      groups.set(key, group);
    }
    return group;
  }

  painted(a: Vertex, b: Vertex, c: Vertex, colors: readonly number[]) {
    if (sameVertex(a, b) || sameVertex(b, c) || sameVertex(c, a)) return;
    const batch = this.active;
    const last = batch.runs[batch.runs.length - 1];
    const finish = this.paving ? undefined : this.detail;
    if (!last || last.paving !== this.paving || last.finish !== finish) {
      batch.runs.push({ start: batch.positions.length / 3, paving: this.paving, finish });
    }
    for (const [i, p] of [a, b, c].entries()) {
      const rgb = colors[i];
      batch.positions.push(p[0], p[1] + this.baseHeight, p[2]);
      batch.colors.push((rgb >>> 16) & 255, (rgb >>> 8) & 255, rgb & 255);
      batch.minX = Math.min(batch.minX, p[0]); batch.maxX = Math.max(batch.maxX, p[0]);
      batch.minZ = Math.min(batch.minZ, p[2]); batch.maxZ = Math.max(batch.maxZ, p[2]);
    }
  }

  triangle(a: Vertex, b: Vertex, c: Vertex, color: number, tone = 1) {
    if (this.surfaceLayer) {
      const original = this.active;
      const slopeLayer = this.surfaceLayer === "ground" ? "terrain" : "terrainShadow";
      drapeTerrain(a, b, c, (p, q, r, onTerrain) => {
        this.active = onTerrain ? this.group(slopeLayer, { x: p[0], z: p[2] }) : original;
        this.shaded(p, q, r, color, tone);
      });
      this.active = original;
    } else {
      this.shaded(a, b, c, color, tone);
    }
  }

  private shaded(a: Vertex, b: Vertex, c: Vertex, color: number, tone: number) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const light = tone * (0.82 + 0.19 * (-0.41 * nx + 0.8 * ny - 0.43 * nz) / (Math.hypot(nx, ny, nz) || 1));
    const shaded = (Math.min(255, Math.round(((color >> 16) & 255) * light)) << 16) |
      (Math.min(255, Math.round(((color >> 8) & 255) * light)) << 8) | Math.min(255, Math.round((color & 255) * light));
    this.painted(a, b, c, [shaded, shaded, shaded]);
  }

  quad(a: Vertex, b: Vertex, c: Vertex, d: Vertex, color: number, tone = 1) {
    this.triangle(a, b, c, color, tone);
    this.triangle(a, c, d, color, tone);
  }

  floor(ring: readonly WorldPoint[], y: number, color: number) {
    for (const [a, b, c] of triangulate(ring)) this.triangle([a.x, y, a.z], [b.x, y, b.z], [c.x, y, c.z], color);
  }

  box(at: Frame, x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    const a = at(x0, y, z0), b = at(x1, y, z0), c = at(x1, y, z1), e = at(x0, y, z1);
    const A = at(x0, y + h, z0), B = at(x1, y + h, z0), C = at(x1, y + h, z1), E = at(x0, y + h, z1);
    this.quad(a, A, B, b, color); this.quad(b, B, C, c, color);
    this.quad(c, C, E, e, color); this.quad(e, E, A, a, color); this.quad(A, E, C, B, color);
  }

  column(base: Vertex, top: Vertex, r: number, tip: number, color: number, sides = 6, cap = true) {
    const rim: Vertex = [top[0] + tip, top[1], top[2]];
    for (let i = 0; i < sides; i++) {
      const a = i * 2 * Math.PI / sides, b = (i + 1) * 2 * Math.PI / sides;
      const dx = Math.cos(a), dz = Math.sin(a), ex = Math.cos(b), ez = Math.sin(b);
      const A: Vertex = [top[0] + tip * dx, top[1], top[2] + tip * dz];
      const B: Vertex = [top[0] + tip * ex, top[1], top[2] + tip * ez];
      this.quad([base[0] + r * dx, base[1], base[2] + r * dz], A, B, [base[0] + r * ex, base[1], base[2] + r * ez], color);
      if (cap && tip > 0 && i > 0 && i < sides - 1) this.triangle(A, rim, B, color);
    }
  }

  finish() {
    const layers: MeshLayer[] = ["sky", "ground", "shadow", "terrain", "terrainShadow", "solid", "stairwell", "garage", "theologyCourt", "complexSunken"];
    const groups = layers.flatMap(layer => [...(this.layers.get(layer)?.values() ?? [])].map(group => ({ layer, group })));
    const size = groups.reduce((sum, { group }) => sum + group.positions.length, 0);
    const positions = new Float32Array(size), colors = new Uint8Array(size);
    const ranges: MeshRange[] = [];
    let offset = 0;
    for (const { layer, group } of groups) {
      if (!group.positions.length) continue;
      positions.set(group.positions, offset); colors.set(group.colors, offset);
      const bounds = { x: (group.minX + group.maxX) / 2, z: (group.minZ + group.maxZ) / 2,
        radius: Math.hypot(group.maxX - group.minX, group.maxZ - group.minZ) / 2 };
      // Preserve the original order of pavement, then flat markings and seams.
      for (const [i, run] of group.runs.entries()) {
        const end = group.runs[i + 1]?.start ?? group.positions.length / 3;
        ranges.push({ layer, ...bounds, start: offset / 3 + run.start, count: end - run.start, paving: run.paving, finish: run.finish });
      }
      offset += group.positions.length;
    }
    return { positions, colors, ranges };
  }
}
