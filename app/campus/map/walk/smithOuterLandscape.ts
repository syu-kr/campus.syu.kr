import { academicEntrances } from "./academicEntrances";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

const smith = academicEntrances.smith.site;
const hedges = [
  { u: -7.04, v: -1.06, width: 7.68 },
  { u: 7.63, v: -1.08, width: 9.12 },
];
// VR 03 shows the seats behind the edge of the public brick walk, on the gravel.
const benches = [
  { u: 7.23, v: -6.42, yaw: smith.yaw - 0.19 },
  { u: 6.28, v: -8.25, yaw: smith.yaw + 0.24 },
].map(({ u, v, yaw }) => ({ ...smith.point(u, v), yaw }));

const notice = { x: -290.55, z: 400.92 };
const noticeFrame = frame(notice.x, notice.z, -1.23);
const trees = [
  { ...smith.point(-6.26, -6.62), radius: 0.34, height: 10.8, lean: -0.62, crown: 3.18, pine: true },
  { ...smith.point(9.46, -7.99), radius: 0.34, height: 9.9, lean: 0.85, crown: 3.30, pine: false },
  { x: -294.37, z: 398.27, radius: 0.31, height: 10.25, lean: -0.3, crown: 2.57, pine: true },
  { x: -294.50, z: 406.37, radius: 0.37, height: 11.7, lean: 0.64, crown: 3.85, pine: false },
];
const mouthRocks = [
  { x: -292.08, z: 401.91, w: 0.92, d: 0.45, h: 0.40, color: 0x9a9381 },
  { x: -293.81, z: 402.88, w: 0.58, d: 0.34, h: 0.31, color: 0xaaa494 },
  { x: -294.80, z: 403.59, w: 0.64, d: 0.37, h: 0.26, color: 0x8f8d7f },
  { x: -296.03, z: 404.05, w: 0.75, d: 0.43, h: 0.37, color: 0xa39e8f },
];

function rectangularFootprint(at: Frame, x: number, z: number, w: number, d: number) {
  return { points: [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([side, end]) => {
    const [px, , pz] = at(x + side * w / 2, 0, z + end * d / 2);
    return { x: px, z: pz };
  }) };
}

export const smithOuterLandscapeFootprints = [
  ...hedges.map(({ u, v, width }) => rectangularFootprint(smith.at, u, v, width, 0.61)),
  ...benches.map(b => rectangularFootprint(frame(b.x, b.z, b.yaw), 0, 0, 1.70, 0.38)),
  rectangularFootprint(noticeFrame, 0, 0, 0.72, 0.09),
  ...mouthRocks.filter(rock => rock.h >= 0.35)
    .map(rock => rectangularFootprint(frame(rock.x, rock.z, -0.32), 0, 0, rock.w * 1.6, rock.d * 1.6)),
];
export const smithOuterLandscapeTrunks = trees.map(({ x, z, radius }) => ({ x, z, radius }));

function crown(mesh: WorldMesh, at: Frame, x: number, y: number, z: number,
  w: number, d: number, height: number, underside: number, hue: number) {
  const rim = (i: number) => {
    const angle = i * Math.PI * 0.5 + 0.31;
    return at(x + Math.cos(angle) * w, y - (i % 2) * 0.125, z + Math.sin(angle) * d);
  };
  for (let i = 0; i < 4; i++) {
    const a = rim(i), b = rim(i + 1);
    mesh.triangle(a, at(x - w * 0.1, y + height, z + d * 0.12), b, hue, 1 + i * 0.045);
    if (underside > 0) mesh.triangle(a, b, at(x + w * 0.14, y - underside, z), hue, 0.84);
  }
}

function drawTrees(mesh: WorldMesh) {
  for (const tree of trees) {
    const { x, z, radius, height, lean, crown: spread, pine } = tree;
    const at = frame(x, z, pine ? -0.53 : -0.22);
    mesh.batch("solid", tree);
    mesh.column(at(0, 0, 0), at(lean, height * 0.82, 0.25), radius, 0.083, pine ? 0x796352 : 0x7c7060, 3, false);
    if (pine) {
      crown(mesh, at, lean - 0.44, height * 0.65, -0.22, spread, spread * 0.68, 1.72, 0.44, 0x405e36);
      crown(mesh, at, lean + 0.16, height * 0.83, 0.35, spread * 0.69, spread * 0.56, height * 0.17, 0.37, 0x496b3a);
    } else {
      crown(mesh, at, lean - 0.96, height * 0.67, -0.69, spread * 0.73, spread * 0.62, height * 0.21, 0.91, 0x4d6740);
      crown(mesh, at, lean + 0.88, height * 0.82, 0.50, spread * 0.67, spread * 0.69, height * 0.18, 0.95, 0x547943);
    }
  }
}

function drawBench(mesh: WorldMesh, b: typeof benches[number]) {
  mesh.batch("solid", b);
  const at = frame(b.x, b.z, b.yaw);
  const board = 0x80634e;
  mesh.quad(at(-0.85, 0.44, -0.19), at(-0.85, 0.44, 0.19), at(0.85, 0.44, 0.19), at(0.85, 0.44, -0.19), board);
  mesh.quad(at(-0.85, 0.40, -0.19), at(-0.85, 0.44, -0.19), at(0.85, 0.44, -0.19), at(0.85, 0.40, -0.19), 0x674c3a);
  for (const x of [-0.60, 0.60]) {
    for (const side of [-1, 1]) {
      mesh.quad(at(x - 0.032, 0.015, side * 0.16), at(x + 0.032, 0.015, side * 0.16),
        at(x + 0.032, 0.40, 0), at(x - 0.032, 0.40, 0), 0x57514b);
    }
  }
}

function drawNotice(mesh: WorldMesh) {
  mesh.batch("solid", notice);
  const face = (w: number, bottom: number, shoulder: number, peak: number, depth: number, color: number) => {
    const ring = [
      noticeFrame(-w, bottom, depth), noticeFrame(w, bottom, depth), noticeFrame(w, shoulder, depth),
      noticeFrame(w * 0.77, shoulder + (peak - shoulder) * 0.70, depth), noticeFrame(0, peak, depth),
      noticeFrame(-w * 0.77, shoulder + (peak - shoulder) * 0.70, depth), noticeFrame(-w, shoulder, depth),
    ];
    for (let i = 1; i < ring.length - 1; i++) mesh.triangle(ring[0], ring[i], ring[i + 1], color);
  };
  face(0.38, 0.36, 1.12, 1.39, 0.005, 0xc7c9c5);
  face(0.346, 0.395, 1.10, 1.35, -0.013, 0x195989);
  for (const x of [-0.26, 0.26]) {
    mesh.quad(noticeFrame(x - 0.033, 0, 0), noticeFrame(x + 0.033, 0, 0),
      noticeFrame(x + 0.033, 0.40, 0), noticeFrame(x - 0.033, 0.40, 0), 0x949b92);
  }
  const rim = (j: number) => noticeFrame(Math.cos(j * Math.PI / 3) * 0.09, 1.16 + Math.sin(j * Math.PI / 3) * 0.09, -0.019);
  for (let i = 1; i < 5; i++) mesh.triangle(rim(0), rim(i), rim(i + 1), 0xe9e9dd);
}

export function drawSmithOuterLandscape(mesh: WorldMesh) {
  mesh.batch("solid", smith.origin);
  for (const { u, v, width } of hedges) {
    const a = u - width / 2, b = u + width / 2, front = v - 0.305, rear = v + 0.305;
    const { at } = smith, height = 0.42, color = 0x657c38;
    mesh.quad(at(a, 0, front), at(a, height, front), at(b, height, front), at(b, 0, front), color);
    mesh.quad(at(a, height, front), at(a, height, rear), at(b, height, rear), at(b, height, front), color);
    // The rear edge backs onto a narrow bed against the wall.
    mesh.quad(at(a, 0, rear), at(a, height, rear), at(a, height, front), at(a, 0, front), color);
    mesh.quad(at(b, 0, front), at(b, height, front), at(b, height, rear), at(b, 0, rear), color);
  }
  for (const [u, v, w, hue] of [[-4.73, -0.51, 0.82, 0x688441], [-7.70, -0.58, 0.88, 0x819748],
    [4.68, -0.56, 0.81, 0x6e8d40], [7.32, -0.62, 0.96, 0x56763b], [11.18, -0.59, 0.79, 0x739242]]) {
    crown(mesh, smith.at, u, 0.30, v, w, 0.41, 0.70, 0, hue);
  }
  drawTrees(mesh);
  for (const bench of benches) drawBench(mesh, bench);
  // Low stones and groundcover frame the visible approach, beyond the asphalt edge.
  for (const rock of mouthRocks) {
    const at = frame(rock.x, rock.z, -0.32);
    mesh.batch("solid", rock);
    crown(mesh, at, 0, 0.07, 0, rock.w, rock.d, rock.h - 0.07, 0, rock.color);
  }
  for (const [x, z, w, d, hue] of [[-291.67, 400.72, 1.29, 0.48, 0x759d3a],
    [-292.85, 401.22, 1.08, 0.55, 0x5f9134], [-294.27, 402.05, 1.15, 0.51, 0x688e3b]]) {
    mesh.batch("solid", { x, z });
    crown(mesh, frame(x, z, -0.30), 0, 0.045, 0, w, d, 0.26, 0, hue);
  }
  drawNotice(mesh);
}
