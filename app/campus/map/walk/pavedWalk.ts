import type { WorldPoint } from "./campusWorld";
import { distanceToEdge, insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// A flat infill between existing roads or paving. Keep the camera on the
// main surface, not on its paint. Ease back to bare ground over the last
// 75 cm outside the patch so the drawing offset doesn't act as a kerb.
export function pavedApron(points: WorldPoint[], height: number) {
  const blend = 0.75;
  const xs = points.map(p => p.x), zs = points.map(p => p.z);
  const west = Math.min(...xs) - blend, east = Math.max(...xs) + blend;
  const south = Math.min(...zs) - blend, north = Math.max(...zs) + blend;
  function heightAt(x: number, z: number) {
    if (x < west || x > east || z < south || z > north) return 0;
    if (insideRing(x, z, points)) return height;
    const p = { x, z };
    let distance = blend;
    for (let i = 0; i < points.length; i++) {
      distance = Math.min(distance, distanceToEdge(p, points[i], points[(i + 1) % points.length]));
    }
    return height * (1 - distance / blend);
  }
  return { points, height, heightAt };
}

// Cross sections share their end vertices even around a bend. Use the same
// panels for the camera's ground contact and for the visible paving.
export function pavedWalk(points: WorldPoint[], width: number, height: number) {
  const normals = points.slice(1).map((b, i) => {
    const dx = b.x - points[i].x, dz = b.z - points[i].z;
    const length = Math.hypot(dx, dz);
    return { x: -dz / length, z: dx / length };
  });
  const sections = points.map(({ x, z }, i) => {
    const a = normals[i - 1] ?? normals[i], b = normals[i] ?? a;
    const k = width / (2 * (1 + a.x * b.x + a.z * b.z));
    const dx = k * (a.x + b.x), dz = k * (a.z + b.z);
    return [{ x: x + dx, z: z + dz }, { x: x - dx, z: z - dz }];
  });
  const panels = sections.slice(1).map(([c, d], i) => [sections[i][0], c, d, sections[i][1]]);
  const xs = sections.flat().map(p => p.x), zs = sections.flat().map(p => p.z);
  const west = Math.min(...xs), east = Math.max(...xs), south = Math.min(...zs), north = Math.max(...zs);
  function contains(x: number, z: number) {
    if (x < west || x > east || z < south || z > north) return false;
    // A point exactly on an end section may be excluded by ray casting.
    return panels.some(ring => insideRing(x, z, ring)) ||
      sections.some(([a, b]) => distanceToEdge({ x, z }, a, b) < 1e-6);
  }
  function draw(mesh: WorldMesh, finish: Parameters<typeof pavingAlong>[0], color: number, edging = 0) {
    mesh.batch("ground");
    for (const [i, ring] of panels.entries()) {
      mesh.withPaving(pavingAlong(finish, points[i], points[i + 1]), () => mesh.floor(ring, height, color));
    }
    if (!edging) return;
    const border = (a: WorldPoint, b: WorldPoint, t: number): Vertex =>
      [a.x + (b.x - a.x) * t, height + 0.003, a.z + (b.z - a.z) * t];
    const k = edging / width;
    for (const [a, b, c, d] of panels) {
      mesh.quad(border(a, d, 0), border(b, c, 0), border(b, c, k), border(a, d, k), 0xc5bfb1);
      mesh.quad(border(d, a, 0), border(c, b, 0), border(c, b, k), border(d, a, k), 0xc5bfb1);
    }
  }
  return { points, width, height, contains, draw };
}

// Both walks use visible, regularly spaced stone courses. The joint is
// level with the stones for walking, including the wider grassy joints.
export function stoneWalk(a: WorldPoint, b: WorldPoint, width: number, height: number,
  columns: number, pitch: number, joint: number, bed: number, stone: number) {
  const walk = pavedWalk([a, b], width, height);
  const at = frame(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const rows = Math.round(length / pitch);
  function draw(mesh: WorldMesh) {
    walk.draw(mesh, "concrete", bed);
    mesh.withPaving(pavingAlong("concrete", a, b), () => {
      for (let i = 0; i < rows; i++) {
        const t = length * i / rows + joint / 2, end = length * (i + 1) / rows - joint / 2;
        for (let j = 0; j < columns; j++) {
          const l = -width / 2 + width * j / columns + joint / 2, r = l + width / columns - joint;
          const y = height + 0.002;
          mesh.quad(at(l, y, t), at(l, y, end), at(r, y, end), at(r, y, t), stone,
            0.95 + ((i * 3 + j * 7) % 5) * 0.022);
        }
      }
    });
  }
  return { ...walk, draw };
}
