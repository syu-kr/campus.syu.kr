import { practiceBuilding } from "./practiceEntrance";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

// Tints approximate the trees at street level and the reflected sky above
// them. The pale south-facing glass and the darker blue west lane differ
// considerably in the same June survey.
function glazing(edge: number, sill: number, sash: number, narrow: boolean) {
  if (narrow) return edge === 5 ? [0x204e75, 0x6794ac] : [0x629293, 0xa0c6bf];
  if (sill < 4) return sash % 2 ? [0x35504e, 0x678077] : [0x1d2d2d, 0x3e5552];
  if (sash % 2 === 0 && sash !== 4) {
    return sill < 10 ? [0x253339, 0x444d4c] : [0x35464f, 0x677981];
  }
  if (edge === 1) return sill < 10 ? [0x426967, 0x8eb8b8] : [0x598f99, 0xa2d5de];
  if (sill < 10) return [0x254548, 0x58737a];
  return sill < 16 ? [0x335f7a, 0x71a0b0] : [0x507e99, 0x8ac6df];
}

// Follow the clockwise GIS outline backwards, so that negative depth faces
// the road. The five storeys and 25 m height are GIS attributes. Window
// groupings use June 2026 imagery. All offsets and sill heights are fitted.
export function drawPracticeBuilding(mesh: WorldMesh) {
  const { points, height } = practiceBuilding;
  mesh.floor(points, height, 0xaebabe);
  for (const [edge, a] of points.entries()) {
    const b = points[(edge + points.length - 1) % points.length];
    const width = Math.hypot(b.x - a.x, b.z - a.z);
    const at = frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));
    const west = edge === 2, north = edge === 5;
    const face = (l: number, r: number, low: number, high: number, depth: number, color: number) =>
      mesh.quad(at(l, low, depth), at(l, high, depth), at(r, high, depth), at(r, low, depth), color);
    // One satin sheet per wall, with the horizontal joints drawn over it.
    // Subdividing the backing into 1 m bands repeated the highlight 25 times.
    const shade = west ? 0xa6b6c3 : north ? 0xacbecf : 0xd4dadd;
    const light = west ? 0xaabcc9 : north ? 0xb9cfda : 0xe0e6e8;
    const p = at(0, 0, 0), q = at(0, height, 0);
    const r = at(width, height, 0), s = at(width, 0, 0);
    mesh.painted(p, q, r, [shade, light, light]);
    mesh.painted(p, r, s, [shade, light, shade]);
    for (let y = 0; y < height; y++) {
      face(0, width, y, y + 0.018, -0.009, west ? 0x647983 : 0x84939b);
    }
    const span = width / Math.round(width / 1.91);
    for (let x = span; x < width - 0.18; x += span) {
      face(x, x + 0.019, 0, height, -0.015, 0x86949d);
    }
    face(0, width, 0, 0.44, -0.025, 0xb7b4ac);
    mesh.box(at, width / 2, height - 1.08, -0.11, width, 0.39, 0.34, 0xe6ebee);
    face(0, width, height - 1.23, height - 1.08, -0.033, 0x889da9);
    face(0, width, height - 1.08, height - 1.02, -0.29, 0x96a7b1);
    face(0, width, height - 0.77, height - 0.69, -0.29, 0xffffff);

    function windowGroup(center: number, sill: number, panes: number, paneWidth = 0.93, h = 2) {
      const l = center - panes * paneWidth / 2, r = center + panes * paneWidth / 2;
      const top = sill + h, bar = sill + h * 0.51;
      face(l, r, sill, top, -0.035, 0xdde4e3);
      for (let i = 0; i < panes; i++) {
        const start = l + i * paneWidth + 0.033, end = l + (i + 1) * paneWidth - 0.033;
        const [low, high] = glazing(edge, sill, i, panes === 1);
        const a = at(start, sill + 0.06, -0.05), b = at(start, top - 0.044, -0.05);
        const c = at(end, top - 0.044, -0.05), d = at(end, sill + 0.06, -0.05);
        mesh.painted(a, b, c, [low, high, high]);
        mesh.painted(a, c, d, [low, high, low]);

        // 1212021371: alternate flyscreens and bright sliding sashes.
        // The short unbroken strip windows are over the two entrances.
        // 1375 and reverse 1387 show full-height lower panes over the
        // flowerbed on the bus-depot side of the canopy.
        if (panes === 1 || (edge === 4 && sill < 4)) continue;
        if (i % 2 === 0) {
          face(start, end, bar, bar + 0.024, -0.064, 0x87979b);
        } else {
          face(start, end, bar, bar + 0.059, -0.079, 0xe7eeec);
          mesh.quad(at(start, sill, -0.052), at(start, top, -0.052),
            at(start - 0.042, top, -0.096), at(start - 0.042, sill, -0.096), 0xe2ecec);
        }
      }
      // Fold the aluminium returns toward the viewer. Even on oblique
      // approaches the glass now sits inside a projecting jamb and sill.
      mesh.quad(at(l, sill, -0.045), at(l, top, -0.045),
        at(l + 0.053, top, -0.121), at(l + 0.053, sill, -0.121), 0xd2dbdb);
      mesh.quad(at(r, sill, -0.045), at(r, top, -0.045),
        at(r - 0.053, top, -0.121), at(r - 0.053, sill, -0.121), 0xc5d0d3);
      mesh.quad(at(l, top - 0.085, -0.054), at(l, top, -0.121),
        at(r, top, -0.121), at(r, top - 0.085, -0.054), 0x4c595f);
      mesh.quad(at(l, sill, -0.14), at(l, sill, 0), at(r, sill, 0), at(r, sill, -0.14), 0xdae4e4);
      face(l, r, sill - 0.055, sill, -0.14, 0xafbabc);
    }
    const stories = [6, 11, 16, 21];
    if (west) {
      // 1212021371, E05. Only a pair of lights next to the door. The long
      // wall above the brick bed is uninterrupted up to the second floor.
      windowGroup(2.67, 1.28, 2, 0.67, 1.69);
      for (const y of stories) {
        // A smaller pair on the return side of the downpipe is visible
        // above the condenser, separate from the four-light bank.
        windowGroup(0.81, y, 2, 0.65);
        windowGroup(3.8, y, 4);
        windowGroup(width - 3.8, y, 4);
      }
      for (const x of [1.58, width - 0.74]) downpipe(mesh, at, x);
      // 1212021371, 54° and 28°. The plaque sits just to the right of
      // the panel joint. A short camera arm projects beside the downpipe.
      const plaque = width - 2 * span + 0.045;
      face(plaque, plaque + 0.49, 1.06, 1.43, -0.042, 0xe4e5dd);
      for (const y of [1.13, 1.19, 1.25]) face(plaque + 0.05, plaque + 0.42, y, y + 0.014, -0.05, 0x74848b);
      const arm = width - 1.02;
      mesh.box(at, arm, 3.06, -0.075, 0.15, 0.18, 0.12, 0xc3c4bb);
      mesh.box(at, arm, 2.88, -0.105, 0.035, 0.18, 0.04, 0x566469);
      mesh.box(at, arm, 2.86, -0.18, 0.05, 0.044, 0.21, 0x818c8d);
      mesh.column(at(arm, 2.89, -0.22), at(arm - 0.1, 2.86, -0.41), 0.06, 0.066, 0xe2e5e6, 6, false);
      mesh.column(at(arm - 0.1, 2.86, -0.41), at(arm - 0.12, 2.854, -0.448), 0.055, 0.055, 0x25343c);
    } else if (edge === 3) {
      for (const y of stories) windowGroup(width / 2, y, 1, 1.94, 0.79);
    } else if (edge === 4) {
      // The wing on the other side of the entrance retains low glazing.
      for (const y of stories) {
        for (const x of [2.48, 7.13, 11.78]) windowGroup(x, y, 4, 0.86);
      }
      windowGroup(3.71, 1, 6, 0.92, 1.85);
      for (const x of [9.22, 11.92]) windowGroup(x, 1, 2, 0.87, 1.85);
      downpipe(mesh, at, 7.45);
    } else if (edge === 1) {
      // 1212021260. Six-light banks on the stair court side. Leave space
      // for the lab and service doors, and the separate glass entrance.
      for (const y of stories) {
        for (const x of [3.7, 10.8, 17.9, 25, 32.1, 39.2]) windowGroup(x, y, 6, 0.87);
      }
      for (const x of [11.6, 19.1, 26.6]) windowGroup(x, 1.98, 6, 0.84);
      windowGroup(34.1, 1.98, 4, 0.88);
      // The school photo looking back from 110 shows a glazed strip
      // over the silver header, below the upper bank on the same axis.
      windowGroup(38.4, 4.34, 4, 0.86, 1.52);
      for (const x of [7.25, 21.45, width - 0.51]) downpipe(mesh, at, x);
    } else if (north) {
      // 1212021387. The circular windows, duct and workshop doors occupy
      // their own bay. Narrow clerestories line up above the rear doors.
      for (const y of [1, ...stories]) {
        for (const x of [3.88, 11.54, 19.20, 26.86, 34.52]) windowGroup(x, y, 6);
        if (y > 1) windowGroup(width - 1.99, y, 1, 2.12, 0.82);
      }
      // The last pair on the fifth storey lines up with the round lights
      // below. It stops before the rectangular duct turns upward.
      windowGroup(38.94, 21, 2);
      for (const x of [15.37, 30.69, width - 0.57]) downpipe(mesh, at, x);
    } else if (edge === 0) {
      // The signed east entry and its round glazing are separate.
      for (const y of stories) windowGroup(width - 1.81, y, 2);
    } else if (width > 4.8) {
      // Short eastern returns are partly concealed. Extend the visible
      // spacing only where the flat section is wide enough.
      const bays = Math.floor(width / 4.8);
      for (let i = 0; i < bays; i++) {
        for (const y of [1, ...stories]) windowGroup(width * (i + 0.5) / bays, y, 4);
      }
    }
  }
}

function downpipe(mesh: WorldMesh, at: Frame, x: number) {
  mesh.box(at, x, 0.34, -0.096, 0.105, 23.65, 0.11, 0x959c9c);
  mesh.quad(at(x, 0.34, -0.157), at(x, 23.99, -0.157), at(x + 0.032, 23.99, -0.157), at(x + 0.032, 0.34, -0.157), 0xf2f3ed);
}
