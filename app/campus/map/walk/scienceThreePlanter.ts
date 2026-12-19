import { roundedCrown } from "./eastPlanting";
import { scienceThreeCrossing } from "./scienceThreeParking";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// June 2026, 1212020872 and 0876. Measure along R23, leaving the full
// 2.25 m sidewalk outside the 3.08 m kerb. Stop at the side alley.
const { x, z, yaw } = scienceThreeCrossing;
const at = frame(x, z, yaw);
const face = 5.42, start = 14.65, end = 25.47;
const rim = [[face, start], [face, end], [6.09, end], [6.1, 17.55], [8.78, 17.4], [8.8, start]];
export const scienceThreePlanter = {
  points: rim.map(([u, v]) => {
    const [x, , z] = at(u, 0, v);
    return { x, z };
  }),
};

export function drawScienceThreePlanter(mesh: WorldMesh) {
  const { points } = scienceThreePlanter;
  mesh.batch("solid", points[0]);
  mesh.floor(points, 0.52, 0x777547);
  for (let i = 0; i < rim.length; i++) {
    const [u, v] = rim[i], [s, t] = rim[(i + 1) % rim.length];
    mesh.quad(at(u, 0, v), at(u, 0.52, v), at(s, 0.52, t), at(s, 0, t), 0xc7c5b9);
  }
  mesh.box(at, face + 0.04, 0.51, (start + end) / 2, 0.19, 0.09, end - start, 0xe4e2d6);
  mesh.box(at, (face + 8.8) / 2, 0.51, start + 0.03, 8.8 - face, 0.09, 0.16, 0xe4e2d6);
  for (let v = start + 0.84; v < end; v += 0.84) {
    mesh.quad(at(face - 0.01, 0.06, v), at(face - 0.01, 0.51, v),
      at(face - 0.01, 0.51, v + 0.018), at(face - 0.01, 0.06, v + 0.018), 0x85877c);
  }
  for (let v = start + 0.32; v < end; v += 0.52) {
    roundedCrown(mesh, at, [5.78, 0.69, v], 0.33, 0.24, 0.46, v, true);
  }
  for (const [v, h] of [[15.85, 3.05], [18.3, 3.65], [20.94, 3.22], [23.8, 3.82]]) {
    const u = v < 17.55 ? 6.43 : 5.83;
    const fork = at(u - 0.04, 1.61, v + 0.11);
    mesh.column(at(u, 0.5, v), fork, 0.09, 0.074, 0x725746, 5, false);
    mesh.column(fork, at(u, h, v), 0.074, 0.046, 0x75533e, 4, false);
    for (const [offset, fraction] of [[-0.69, 0.63], [0.65, 0.77], [0, 1]]) {
      const tip: Vertex = [u - 0.13, h * fraction, v + offset];
      mesh.column(fork, at(...tip), 0.06, 0.035, 0x705544, 4, false);
      roundedCrown(mesh, at, tip, 0.55, 0.3, 0.99, v + offset, true);
    }
  }
}
