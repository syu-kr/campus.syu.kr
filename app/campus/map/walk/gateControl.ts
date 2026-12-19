import { pavingAlong } from "./pavementFinish";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";
import type { WorldLabel } from "./worldLabels";

// Kakao 1212020119, 0124, 0128, 0132. The toll island is well inside
// the campus, separate from the guardhouse at the stone gate. Dimensions
// and arm angles approximate the photographed configuration.
const booth = { x: 1.52, z: 95 };
const at = frame(booth.x, booth.z);
const trim = 0xd6cfc0, steel = 0x454a49, amber = 0xf1b629, white = 0xf8f4df;
const island = [[-0.91,-5.5],[-0.5,-6],[0.5,-6],[0.91,-5.5],[0.91,6.5],[0.5,7],[-0.5,7],[-0.91,6.5]]
  .map(([u,v]) => ({ x: booth.x + u, z: booth.z + v }));
const sign = { x: booth.x, z: 90.25 };
export const gateControlLabels: WorldLabel[] = [
  { text: "입구", center: [sign.x, 1.62, sign.z - 0.065], groundAnchor: sign, right: [1,0],
    width: 0.53, height: 0.245, color: "#fff5ce" },
  { text: "출구", center: at(0, 1.75, 2.43), groundAnchor: booth, right: [-1,0],
    width: 0.62, height: 0.24, color: "#fff5ce" },
];

export const gateControlFootprints = [
  { points: island },
  // The outbound arm is down in the north-facing view. Leave the
  // inbound lane and both pedestrian routes clear.
  { points: [[-3.9,-3.32],[-0.48,-3.32],[-0.48,-3.18],[-3.9,-3.18]]
    .map(([u,v]) => ({ x: booth.x + u, z: booth.z + v })) },
];

// Bridge the gaps between the independently mapped lane centre lines and
// the western kerb. Draw below the mapped roads, before any signs or paint.
export function drawGateApron(mesh: WorldMesh) {
  mesh.batch("ground");
  const edges = [
    // 1212020070/0089. The two driveways share paving to the painted
    // splitter. The outer edge follows the guardhouse curb, not a chord.
    [-41,-15.85,6],[-22,-14.3,12],[-18,-14,15.5],[-15,-13.72,12.3],
    [-11,-13.4,8.9],[-7,-13.1,5.45],[-3,-12.8,3.28],[1.4,-12.4,1.86],
    [5,-12.1,1.46],[21.2,-10.6,2.15],[79.6,-8.78,5.66],
    [103.6,-8.02,5.19],[110.7,-7.8,4.48],[117.4,-2.82,3.8],
  ];
  mesh.withPaving(pavingAlong("asphalt", booth), () => {
    // 1212020070 and 0074. Close both holes beneath the exterior zebra
    // before its stripes are drawn into the flat ground layer.
    mesh.floor([[1,-41],[3.9,-45.1],[14.6,-35.5],[10.7,-30],[4,-33]]
      .map(([x,z]) => ({x,z})), 0.021, 0x707574);
    for (let i = 1; i < edges.length; i++) {
      const [z, l, r] = edges[i - 1], [end, left, right] = edges[i];
      mesh.quad([l,0.021,z], [left,0.021,end], [right,0.021,end], [r,0.021,z], 0x707574);
    }
  });
}

function paint(mesh: WorldMesh) {
  mesh.batch("ground");
  for (const side of [-1,1]) {
    const start = side > 0 ? -6 : 7;
    const tip = start - side * 7.8;
    for (const s of [-1,1]) {
      mesh.quad(at(s * 1.1,0.044,start), at(s * 0.07,0.044,tip),
        at(-s * 0.07,0.044,tip), at(s * 0.94,0.044,start), amber);
      mesh.quad(at(s * 1.1,0.044,-6), at(s * 1.1,0.044,7),
        at(s * 0.94,0.044,7), at(s * 0.94,0.044,-6), amber);
    }
    for (let j = 0; j < 4; j++) {
      const d = j * 1.65, z = start - d * side, w = 1 - d / 7.8;
      mesh.quad(at(-w,0.046,z), at(-w,0.046,z + 0.14), at(w,0.046,z + 0.14), at(w,0.046,z), amber);
    }
    // Opposing approaches have staggered white and yellow transverse bands.
    const x = side > 0 ? 1.14 : -5.92, span = side > 0 ? 2.93 : 4.74;
    const v = side > 0 ? -5.6 : 7.4;
    mesh.quad(at(x,0.043,v), at(x,0.043,v+1.4), at(x+span,0.043,v+1.4), at(x+span,0.043,v), white);
    for (let i = 0; i < span - 0.7; i += 0.98) {
      mesh.quad(at(x+i,0.047,v), at(x+i+0.37,0.047,v+1.4),
        at(x+i+0.86,0.047,v+1.4), at(x+i+0.49,0.047,v), amber);
    }
  }
  // 1212020119 facing north: a separate striped band meets the narrow
  // end of the yellow taper before the one alongside the booth.
  const start = -12.94, end = -11.40;
  mesh.quad(at(0.47,0.044,start),at(0.47,0.044,end),at(3.80,0.044,end),at(3.80,0.044,start),white);
  for (let i = 0; i < 4; i++) {
    const x = 0.47+i*0.83;
    mesh.quad(at(x,0.048,start),at(x+0.36,0.048,end),
      at(x+0.77,0.048,end),at(x+0.41,0.048,start),amber);
  }
  mesh.withPaving(pavingAlong("concrete", booth), () => mesh.floor(island,0.205,0xbcb8ab));
  for (const [i,a] of island.entries()) {
    const b = island[(i+1) % island.length];
    mesh.quad([a.x,0.02,a.z],[a.x,0.205,a.z],[b.x,0.205,b.z],[b.x,0.02,b.z], amber);
  }
}

function wing(mesh: WorldMesh, side: number) {
  const radius = side < 0 ? 4.98 : 4.17;
  const edge = (t: number, y: number, z: number) =>
    at(side * radius * t, 4.24 + 1.14 * t + 0.41 * Math.sin(t * Math.PI) + y, z);
  for (let i = 0; i < 7; i++) {
    const t = i/7, u = (i+1)/7;
    mesh.quad(edge(t,0,-3), edge(t,0,3), edge(u,0,3), edge(u,0,-3), 0xe0cdb4);
    for (const z of [-3,-1.5,0,1.5,3]) {
      mesh.quad(edge(t,-0.13,z), edge(t,0.04,z), edge(u,0.04,z), edge(u,-0.13,z), 0xb4a38a);
    }
    mesh.quad(edge(t,-0.04,-3), edge(t,-0.04,3), edge(t,0,3), edge(t,0,-3), 0xbba886);
  }
  for (const v of [-1.84,1.84]) {
    mesh.column(at(side*0.55,2.65,v), edge(0.13,0,v), 0.082,0.075,steel,5);
    mesh.column(at(side*0.55,3.18,v), edge(0.53,0,v), 0.07,0.06,trim,5);
  }
}

function barrier(mesh: WorldMesh, side: number) {
  const z = side < 0 ? -3.25 : 3.4, x = side * 0.63;
  mesh.box(at,x,0.13,z,0.42,1.08,0.56,0x20272b);
  mesh.box(at,x,0.19,z,0.44,0.89,0.32,amber);
  // Build a solid rectangular beam with alternating reflector bands.
  const angle = side > 0 ? 1.19 : 0;
  const beam = (d: number, h: number, v: number): Vertex =>
    at(x + side*(d*Math.cos(angle)-h*Math.sin(angle)),1.13+d*Math.sin(angle)+h*Math.cos(angle),z+v);
  for (let i = 0; i < 9; i++) {
    const a = i*0.36, b = a+0.36, color = i%2 ? white : 0xd54236;
    for (const v of [-0.05,0.05]) {
      mesh.quad(beam(a,-0.065,v),beam(a,0.065,v),beam(b,0.065,v),beam(b,-0.065,v),color);
    }
    mesh.quad(beam(a,0.065,-0.05),beam(b,0.065,-0.05),beam(b,0.065,0.05),beam(a,0.065,0.05),color);
  }
}

export function drawGateControl(mesh: WorldMesh) {
  paint(mesh);
  mesh.batch("shadow", booth);
  mesh.quad(at(-4,0.055,-2.4),at(-4,0.055,3.7),at(4.6,0.055,3.7),at(4.6,0.055,-2.4),0x181c23);
  mesh.batch("solid", booth);
  // 1212020124: brushed metal apron and a broad opaque head above
  // the narrow row of sliding windows, with a small louvred vent.
  mesh.box(at,0,0.1,0,1.47,0.89,4.35,0xb5afa3);
  mesh.box(at,0,0.99,0,1.45,1.32,4.32,0x202f32);
  for (const x of [-0.72,0.72]) {
    for (const z of [-2.15,-1.05,0,1.05,2.15]) mesh.box(at,x,0.95,z,0.085,0.93,0.067,trim);
    mesh.box(at,x,1.65,0,0.062,0.052,4.31,trim);
    mesh.box(at,x,1.88,0,0.065,0.43,4.31,0xb9b8aa);
    mesh.box(at,x,0.96,0,0.11,0.048,4.35,0xc6c9c6);
  }
  mesh.box(at,0.76,1.96,-1.83,0.047,0.29,0.30,0x596163);
  for (let i = 0; i < 4; i++) mesh.box(at,0.79,2+i*0.053,-1.83,0.03,0.024,0.22,0xc9cdbf);
  mesh.box(at,0,2.31,0,1.58,0.52,4.5,trim);
  mesh.box(at,0,2.83,0,1.63,0.08,4.56,steel);
  mesh.box(at,0,2.91,0.39,0.77,0.57,0.43,0xdbc8a5);
  mesh.box(at,0.39,3.02,0.39,0.02,0.34,0.32,0xb9aa94);
  // 1212020128: a yellow terminal and separate grit box at the
  // north end of the island. Both stay within the existing kerb.
  mesh.box(at,-0.36,0.15,3.56,0.74,1.2,0.84,amber);
  mesh.box(at,-0.36,0.84,3.99,0.63,0.46,0.025,0x2d4378);
  mesh.box(at,-0.36,0.15,5.03,0.89,0.56,0.72,0xce981f);
  mesh.box(at,-0.36,0.71,5.03,0.97,0.09,0.8,amber);
  mesh.box(at,0,1.39,2.35,0.93,0.74,0.13,0x224577);
  for (const side of [-1,1]) {
    wing(mesh,side);
    barrier(mesh,side);
  }
  mesh.batch("solid", sign);
  const front = frame(sign.x, sign.z);
  mesh.box(front,0,0.17,0,0.08,1.25,0.08,steel);
  mesh.box(front,0,1.29,0,0.81,0.6,0.11,0x225184);
}
