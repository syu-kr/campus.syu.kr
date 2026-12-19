import { drawSurveyPine } from "./coreSurvey";
import { roundedCrown } from "./eastPlanting";
import { drawParkingLine } from "./parkingMarkings";
import { pavingAlong } from "./pavementFinish";
import { frame, type WorldMesh } from "./worldMesh";

// Northwest mouth of the motto-stone roundabout. Along the last segment of
// 968368474, +v points away from the roundabout and +u toward Centennial.
// In 1212021799 (303 degrees) the footway with two bollards is BEYOND this
// island. 1212020293 and the reverse view 1212020297 show the hatched side.
const lane = frame(-155.6, 402.6, Math.atan2(-32.5, 20.2));
function point(u: number, v: number) {
  const [x, , z] = lane(u, 0, v);
  return { x, z };
}

// Leave the paved opening leading to both bollards and the stone path clear.
// Kerb, hedge and walker contact share a rounded nose and flared west end.
const outline = [
  [2.74, 5.5], [2.82, 4.78], [3.14, 4.23], [3.66, 3.94], [4.29, 3.93],
  [4.79, 4.17], [5.16, 4.75], [5.39, 8.4], [6.93, 23.4], [6.38, 24.4],
  [3.13, 24.4], [2.77, 23.7],
];
export const forkGarden = { points: outline.map(([u, v]) => point(u, v)) };

// Small blue direction panel at the end of the painted splitter. Only
// the arrow is legible in the two opposing views, not the lettering.
export const forkSign = { x: -163.22, z: 399.91, radius: 0.065 };

function directionPanel(mesh: WorldMesh) {
  const at = frame(forkSign.x, forkSign.z, 1.2);
  mesh.batch("solid", forkSign);
  mesh.column(at(0, 0, 0), at(0, 1.69, 0), 0.045, 0.045, 0x868982, 5, false);
  mesh.box(at, 0, 1.16, 0, 0.82, 0.66, 0.08, 0xe3e5df);
  mesh.quad(at(-0.4, 1.45, 0.042), at(0.4, 1.45, 0.042), at(0.4, 1.81, 0.042), at(-0.4, 1.81, 0.042), 0x24589b);
  mesh.quad(at(0.29, 1.59, 0.046), at(0.29, 1.66, 0.046), at(-0.12, 1.66, 0.046), at(-0.12, 1.59, 0.046), 0xffffff);
  mesh.triangle(at(-0.32, 1.625, 0.046), at(-0.11, 1.76, 0.046), at(-0.11, 1.49, 0.046), 0xffffff);
}

export function drawForkGarden(mesh: WorldMesh) {
  directionPanel(mesh);
  const ring = forkGarden.points;
  mesh.batch("ground");
  // Bridge the triangular grass gap between the circular apron and the
  // diagonal. Stop short of the slab walk and keep its edging visible.
  mesh.withPaving(pavingAlong("asphalt", ring[0]), () => {
    mesh.floor([point(1.4, -1.5), point(5.68, 1.5), point(5.75, 8.5), point(7.1, 23.4),
      point(2.64, 23.4), point(2.36, 5.25)], 0.025, 0x707574);
    mesh.floor([point(-1.05, 6.2), point(-3.03, 6.2), point(-4.97, 3.5),
      point(-4.33, 0.55), point(-1.01, -0.75)], 0.025, 0x707574);
  });
  mesh.floor(ring, 0.157, 0xbdbbb2);
  const hedge = outline.map(([u, v]) => point(u + (4.2 - u) * 0.115, v + (14 - v) * 0.018));
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length];
    mesh.quad([a.x, 0, a.z], [a.x, 0.157, a.z], [b.x, 0.157, b.z], [b.x, 0, b.z], 0xadaea4);
  }
  mesh.withFinish("lawn", () => {
    mesh.floor(hedge, 0.57, 0x77953c);
    for (const [i, a] of hedge.entries()) {
      const b = hedge[(i + 1) % hedge.length];
      mesh.quad([a.x, 0.15, a.z], [a.x, 0.57, a.z], [b.x, 0.57, b.z], [b.x, 0.15, b.z], 0x547531);
    }
  });
  // The usable lane is about 3.5 m between the yellow edge and the hatch.
  const line = (a: number, b: number, c: number, d: number) => {
    const p = point(a, b), q = point(c, d);
    drawParkingLine(mesh, [p.x, p.z], [q.x, q.z], 0.051, 0xe4bb48, 0.115);
  };
  line(1.87, 1.15, 2.16, 2.85);
  line(2.16, 2.85, 2.43, 4.7);
  line(2.43, 4.7, 2.43, 20.8);
  line(-1.08, 5.75, -1.08, 22.45);
  for (let v = 6.35; v <= 22.45; v += 1.78) line(-2.71, v - 0.77, -1.08, v);

  for (const [u, v, height, yaw] of [[3.88, 9.9, 9.7, -0.9], [4.86, 14.5, 11.2, 1.52],
    [3.84, 20.3, 9.55, -1.7]]) {
    drawSurveyPine(mesh, { ...point(u, v), radius: 0.245, height, yaw });
  }
  mesh.batch("solid", point(4, 7));
  mesh.withFinish("greenery", () => {
    for (const [u, v, rise] of [[3.62, 5.55, 0.38], [4.44, 7.5, 0.56], [3.66, 11.8, 0.42],
      [5.09, 17, 0.66], [4.85, 22.6, 0.5]]) {
      roundedCrown(mesh, lane, [u, 0.65, v], 0.69, rise, 1.0, v, true);
    }
  });
}
