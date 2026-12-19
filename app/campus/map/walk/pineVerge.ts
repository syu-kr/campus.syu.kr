import { terrainHeight } from "./terrain";
import { pavingAlong } from "./pavementFinish";
import { frame, type WorldMesh } from "./worldMesh";

// The forest edge is outside the west rail. A continuous low layer obscures
// the flat horizon between the trunks; uneven crowns overlap above it.
// Sampled bends, not a surveyed tree inventory (Kakao 1212020111–0244).
const bank = [[-18,13],[-16.6,54],[-15.3,110],[-16.4,135],[-22,150],[-36,170],
  [-62,196],[-80,221],[-105,269],[-130,319],[-151,357]];
const trees: { x: number; z: number; r: number; h: number }[] = [];
for (let i = 1; i < bank.length; i++) {
  const [x,z] = bank[i - 1], dx = bank[i][0]-x, dz = bank[i][1]-z;
  const count = Math.ceil(Math.hypot(dx,dz) / 6.4);
  for (let j = 0; j < count; j++) {
    const t = j / count, k = trees.length;
    trees.push({ x: x + t*dx, z: z + t*dz, r: 4.6 + Math.sin(7.5*k), h: 9.3 + 2.5*Math.cos(k*4.1) });
  }
}

function crown(mesh: WorldMesh, x: number, z: number, base: number, r: number, height: number, seed: number) {
  const at = frame(x, z, seed * 1.63);
  const ring = Array.from({ length: 6 }, (_, i) => {
    const a = i * Math.PI / 3;
    return at(Math.sin(a)*r, base + height*(0.41 + 0.09*Math.sin(seed+i)), Math.cos(a)*r*1.12);
  });
  const top = at(r*0.16, base+height, 0), bottom = at(-r*0.11,base,-r*0.08);
  const high = [0x789446,0x628747,0x587a43,0x739950][seed%4], low = 0x233e2d;
  const colors = [0x345836,0x53773b,0x416938,0x587b38,0x476738,0x39643e];
  for (let i = 0; i < ring.length; i++) {
    const next = (i+1) % ring.length;
    mesh.painted(ring[i], top, ring[next], [colors[i],high,colors[next]]);
    mesh.painted(ring[i], bottom, ring[next], [colors[i],low,colors[next]]);
  }
}

// 1212020070 / 0085 / 1831. The entrance looks across the exit
// toward a low masonry edge with a continuous stand of broadleaf trees.
// Keep the backdrop beyond the western walking boundary.
function drawGateWood(mesh: WorldMesh) {
  for (let i = 0; i < 10; i++) {
    const z = -44 + i * 6.2, x = -24 + i * 0.29;
    const at = frame(x, z, 0.047);
    mesh.batch("solid", { x, z });
    mesh.box(at, 0, -1.5, 0, 0.32, 3.25, 6.24, 0xb7b7a7);
    mesh.box(at, 0, 1.75, 0, 0.43, 0.13, 6.24, 0x929682);
    mesh.box(at, 0, 0, -3, 0.48, 1.96, 0.37, 0xa6a798);
    const height = 10.4 + 1.68 * Math.cos(i * 1.71);
    mesh.column(at(-2.6, -1.7, 0), at(-2.7, height * 0.67, 0), 0.24, 0.13, 0x62513f, 5, false);
    crown(mesh, x - 2.7, z, 2.3, 5.7, height, i);
    crown(mesh, x - 4.1, z - 2.7, 0.85, 4.7, height * 0.69, i + 1);
    crown(mesh, x - 10, z, -1.5, 7.4, height * 1.35, i + 2);
  }
}

function westWood(mesh: WorldMesh) {
  drawGateWood(mesh);
  mesh.batch("ground");
  for (let i = 1; i < bank.length; i++) {
    const [x,z] = bank[i-1], [u,v] = bank[i];
    mesh.quad([x+2,0.006,z],[x-34,0.006,z],[u-34,0.006,v],[u+2,0.006,v],0x776f49);
  }
  mesh.withFinish("greenery", () => {
    for (const [i,{x,z,r,h}] of trees.entries()) {
      mesh.batch("solid", { x,z });
      const lean = Math.sin(i)*0.75;
      mesh.column([x-3,-0.9,z],[x-3+lean,h*0.75,z],0.21,0.11,0x66533b,4,false);
      crown(mesh,x-2.9+lean,z,h*0.3,r,h*0.74,i);
      // Anchor the deep crowns on the hillside, including the exposed
      // southern edge seen from the entrance at eye level.
      if (z < 124) {
        mesh.column([x - 8.6, -1, z + 2], [x - 8.6, h * 0.6, z + 2], 0.25, 0.12, 0x66533b, 5, false);
        crown(mesh, x - 7, z - 1, -1.4, r * 1.25, h * 0.81, i + 4);
        crown(mesh, x - 15, z, -1.8, r * 1.95, h * 1.26, i + 5);
      }
      crown(mesh,x-8.6,z+2,0.9,r*1.63,h*1.37,i+1);
      crown(mesh,x-1.25,z,-1.05,r*0.85,3.45+1.3*Math.sin(i*2),i+2);
      if (!(i%2)) crown(mesh,x-17,z,3,r*2.4,h*1.8,i+3);
      if (z > 177) crown(mesh,x+0.8,z,-0.8,2.95,2.0+0.4*Math.cos(i),i+2);
    }
  });

}

// Openings in the east pavement correspond to the branches at 149/211 m.
// Stripes follow the crossing direction, not a world-aligned bounding box.
function junction(mesh: WorldMesh, x: number, z: number, yaw: number, red: boolean) {
  const at = frame(x,z,yaw);
  mesh.batch("ground");
  const ground = (left: number, right: number, from: number, to: number, y: number, color: number) =>
    mesh.quad(at(left,y,from),at(left,y,to),at(right,y,to),at(right,y,from),color);
  mesh.withPaving(pavingAlong("asphalt", {x,z}), () => {
    // Carry the asphalt into the triangular margins exposed by cutting
    // the two oblique openings in the lowered pavement.
    ground(-3.75,3.75,2.25,6.9,0.026,0x707574);
    ground(-3.15,3.15,6.9,8.6,0.026,0x707574);
  });
  // 1212020144 and 0183. Both crossings are white over grey.
  // The red strip starts beyond the first crossing beside the grey slabs.
  if (red) {
    mesh.withPaving(pavingAlong("asphalt",{x,z}), () => ground(-2.8,0.93,6.7,23,0.034,0x9b5459));
    mesh.withPaving(pavingAlong("slab",{x,z}), () => ground(0.93,2.8,6.7,23,0.034,0xb2b6b5));
    // 1212020144: the yellow guide runs down the grey side, the red
    // section has a white margin. Both terminate at the crossing.
    ground(1.62,1.94,6.7,23,0.04,0xe9be52);
    for (let i = 0; i < 3; i++) {
      const u = 1.66 + 0.095 * i;
      ground(u, u + 0.025, 6.71, 23, 0.046, 0xc69738);
    }
    ground(0.88,1.00,6.7,23,0.042,0xbebcb4);
    ground(2.73,2.91,6.7,23,0.044,0xd1ccc2);
    ground(2.91,5.24,7.4,23,0.023,0x939452);
    ground(-4.93,-2.86,7.2,23,0.024,0x748946);
    ground(-2.86,-2.68,6.7,23,0.04,0xe5ddd5);
  } else {
    // June 2025 reverse view 1198343641: the booth stands on a white
    // apron on the right. The centre stripe breaks before the widening.
    mesh.withPaving(pavingAlong("concrete",{x,z}), () => {
      ground(2.83,5.92,8.1,15.5,0.036,0xc6c5bd);
      mesh.quad(at(2.83,0.036,8.1),at(3.7,0.036,8.1),at(4.6,0.036,6.6),at(3.52,0.036,6.53),0xc6c5bd);
    });
    ground(2.68,2.86,8.1,15.5,0.046,0xe2dfd3);
    ground(-0.065,0.065,6.68,15.2,0.04,0xddac43);
    ground(-3.12,-2.9,7,18.6,0.04,0xd4cfc5);
    ground(-5.2,-3.12,7,18.6,0.032,0x729044);
    ground(-1.62,-0.25,7.15,7.52,0.041,0xf0ede3);
  }
  for (let i = 0; i < 7; i++) {
    const a = -2.72 + i*0.83;
    ground(a,a+0.435,3.75,6.39,0.039,0xf0ede3);
  }
  // Hedges flank the first fork, stopping short of both white crossings.
  if (red) {
    mesh.batch("solid", { x,z });
    mesh.withFinish("greenery", () => {
      for (const [u, v] of [[-3.78,8.4],[-3.94,10.1],[-3.63,11.86],[-3.82,13.68],
        [-3.83,15.1],[3.99,8.22],[4.08,11.12],[4.06,14.75],[3.96,17.89]]) {
        const [px,,pz] = at(u,0,v);
        crown(mesh,px,pz,0.05,u < 0 ? 1.04 : 0.73,u < 0 ? 0.87 : 0.61,Math.round(v));
      }
    });
  }
}

const boards = [
  { x: 8.2, z: 130, yaw: -1.29, width: 9.2, depth: 0.17 },
  { x: 5.3, z: 139.25, yaw: -1.21, width: 8.5, depth: 0.17 },
];
const shed = { x: -118.4, z: 351.3, yaw: -0.45, width: 3.3, depth: 2.55 };
const bench = { x: -81.8, z: 280.6, yaw: -2.66, width: 2.2, depth: 0.62 };
// 1212020089 at 49° and 0093 at 78° show a two-tier light behind
// the map. 0097 at 103° and 0103 show separate screens on either side
// of the gap. Only their pavement-facing portions can be located.
const floodlight = { x: 18.25, z: 21.3, width: 0.35, depth: 0.35, yaw: 0 };
const screens = [
  { x: 17.9, z: 35.5, yaw: 0, width: 0.1, depth: 25, lower: 0.72, upper: 3.4 },
  { x: 17.9, z: 85.5, yaw: 0, width: 0.1, depth: 65, lower: 0.06, upper: 2.16 },
];
export const pineFixtures = [...boards, shed, bench, floodlight, ...screens].map(({x,z,yaw,width,depth}) => {
  const at = frame(x,z,yaw);
  return { points: [[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v]) => {
    const [x,,z] = at(u*width/2,0,v*depth/2);
    return { x,z };
  }) };
});

const eastTrees = [
  [12,53],[12,68],[11.5,85],[11.25,101],[10.5,117],[7,138],
  [-5,169],[-17,187],[-25,195],[-37,206],[-48,213],
  [-53,232],[-60,242],[-66,252],[-74,270],[-85,294],[-95,310],[-105,336],[-115,359],
];
export const pineVergeTrunks = eastTrees.map(([x,z]) => ({ x,z,radius: 0.22 }));

function courtEdge(mesh: WorldMesh) {
  mesh.batch("solid",floodlight);
  const pole = frame(floodlight.x,floodlight.z,-1.54);
  mesh.column(pole(0,-0.1,0),pole(0,9.75,0),0.17,0.09,0x414e50,6);
  for (const y of [8.11,9.34]) {
    mesh.box(pole,0,y,0,3.21,0.09,0.12,0x47535b);
    for (const u of [-1.27,-0.5,0.5,1.27]) {
      mesh.box(pole,u,y+0.09,0,0.6,0.22,0.35,0x36434a);
      mesh.quad(pole(u-0.26,y+0.08,-0.18),pole(u+0.26,y+0.08,-0.18),
        pole(u+0.26,y+0.08,0.15),pole(u-0.26,y+0.08,0.15),0xe6ddb9);
    }
  }
  for (const screen of screens) {
    const {x,depth,lower,upper} = screen;
    for (let i = 0; i <= depth; i += 5) {
      const z = screen.z-depth/2+i, at = frame(x,z);
      mesh.batch("solid",{x,z});
      mesh.box(at,0,-0.1,0,0.1,4.0,0.11,0x38594f);
      if (i === depth) continue;
      const rise = terrainHeight(x,z+5)-terrainHeight(x,z);
      // Leave the mesh above the green cloth open to the sky.
      for (const y of [0.17,upper+0.15,3.82]) {
        mesh.quad(at(0,y,0),at(0,y+0.04,0),at(0,y+rise+0.04,5),at(0,y+rise,5),0x4c7161);
      }
      mesh.quad(at(0,lower,0),at(0,upper,0),at(0,upper+rise,5),at(0,lower+rise,5),
        i%10 === 0 ? 0x417f70 : 0x478676);
    }
  }
}

function eastVerge(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("gravel", bench), () => mesh.floor([
    [-58,239],[-71,265],[-91.5,303.5],[-107,328],[-121.5,358],[-108,359],
    [-88,325],[-68,285],[-52,249],
  ].map(([x,z]) => ({x,z})),0.012,0xb6a078));
  courtEdge(mesh);
  mesh.withFinish("greenery", () => {
    for (const [i,t] of pineVergeTrunks.entries()) {
      mesh.batch("solid", t);
      const lean = Math.sin(i*3.5), h = 8 + 1.7*Math.cos(i);
      mesh.column([t.x,0,t.z],[t.x+lean,h,t.z],t.radius,0.115,0x735542,5);
      crown(mesh,t.x+lean,t.z,h-2,4.8,h*0.81,i);
      if (t.z < 220) crown(mesh,t.x+0.7,t.z,-0.17,2.3,1.4,i+1);
      else {
        const p = frame(t.x,t.z,-0.48);
        mesh.column(p(lean*0.55,h*0.55,0),p(1.4,h*0.97,1.2),0.11,0.06,0x835d40,4);
        crown(mesh,t.x+2.25,t.z+1,h-1,3.5,h*0.46,i+1);
      }
      mesh.batch("shadow",t);
      mesh.floor(Array.from({length:10}, (_,j) => {
        const a = j * Math.PI/5, r = 3.6 + 0.6 * Math.cos(j*2.8+i);
        return { x: t.x + r*Math.sin(a), z: t.z + 0.9*r*Math.cos(a) };
      }),0.055,0x223324);
    }
  });
  // The paired poster frames are separated by a tree. Do not bake a
  // dated banner or any of the parked cars into the scene.
  for (const [i,panel] of boards.entries()) {
    mesh.batch("solid", panel);
    const {x,z,yaw,width,depth} = panel, at = frame(x,z,yaw);
    // 1212020132. Five closely spaced rows face the toll booth on the
    // first frame. The second one has two bands and an open top.
    const h = i === 0 ? 4.72 : 4.05;
    const rows = i === 0 ? [0x5966a2,0xe5e5df,0xe8dd7d,0xdeddea,0xf1ecdf] : [0xeacabf,0xe3e0dc];
    for (const side of [-1,1]) mesh.box(at,side*(width/2-0.1),-0.42,0,0.15,h+0.5,depth,0x687878);
    mesh.box(at,0,h,0,width,0.28,depth,0x35465a);
    for (const [j,color] of rows.entries()) {
      const y = (i === 0 ? 0.58 : 1.04) + j*0.82;
      mesh.box(at,0,y,0,width-0.21,0.775,0.07,color);
      const left = -width*0.38;
      const front = (u: number,v: number) => at(u,y+v,0.046);
      mesh.quad(front(left,0.36),front(-left,0.36),front(-left,0.49),front(left,0.49),
        color === 0x5966a2 ? 0xdce3d8 : 0x717f9a);
    }
  }
  mesh.batch("solid", shed);
  const hut = frame(shed.x,shed.z,shed.yaw);
  mesh.box(hut,0,-0.11,0,shed.width,2.52,shed.depth,0xe8e6da);
  mesh.box(hut,0,2.41,0,3.66,0.17,2.9,0x646c69);
  mesh.box(hut,-0.55,0,-1.28,0.94,2,0.08,0x949897);
  mesh.box(hut,0.79,1,-1.28,1.13,1,0.08,0x536362);
  mesh.batch("solid", bench);
  const seat = frame(bench.x,bench.z,bench.yaw);
  mesh.box(seat,0,0.42,0,bench.width,0.09,bench.depth,0x866147);
  mesh.box(seat,0,0.65,-0.25,bench.width,0.32,0.08,0x77513e);
  for (const x of [-0.84,0.84]) mesh.box(seat,x,0,0,0.1,0.86,0.45,0x3f5044);
}

export function drawPineVerge(mesh: WorldMesh) {
  westWood(mesh);
  eastVerge(mesh);
  junction(mesh,-5.7,149.1,Math.atan2(60.6,58.6),true);
  junction(mesh,-57.6,211.5,Math.atan2(24.8,13.8),false);
}
