import geometry from "./campus-geometry.json";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

// TS15: 1212020634/0638/0642/0646, June 2026. The four intersecting
// sight lines place the first-floor corner near (30.1,408.3). The public
// classroom plans do not dimension this exterior. All offsets are estimates.
export const johnId = 381133971;
export const museumId = 381133970;
const nodes = (id: number) => geometry.buildings.find(b => b.id === id)!.nodes;
const pt = ([, x, z]: number[]) => ({ x, z });
export const museumNodes = nodes(museumId);
export const museumArc = [
  { x: 15.4, z: 402.7 }, { x: 21.7, z: 406.2 }, { x: 23.2, z: 407.1 },
  { x: 25.8, z: 410.1 }, { x: 27.27, z: 414.06 }, { x: 26.6, z: 417.4 },
  { x: 22.4, z: 420.6 },
];
export const museumOutline = [...museumNodes.slice(0, 7).map(pt), ...museumArc];
export const johnCorner = { x: 30.35, z: 408.5 };
export const johnFront = [
  { x: 42.8, z: 410.1 }, { x: 39.65, z: 409.9 }, { x: 35.8, z: 409.1 },
  johnCorner, { x: 32.32, z: 416.81 },
];
const john = nodes(johnId);
export const johnOutline = [...john.slice(0, 5).map(pt), ...johnFront, ...john.slice(12).map(pt)];

// The southwest return is blind, the two road-facing bays have tall slit
// windows. A perforated screen projects over the first-floor stonework.
export function drawJohnScreen(mesh: WorldMesh, at: Frame, width: number, end: number, top: number) {
  const lip = 0.48;
  // Small stone upstand along the front only. It stays inside the
  // pedestrian setback from the wall and stops short of the passage.
  mesh.box(at, width / 2, 0.061, -0.105, width, 0.126, 0.21, 0xbdb5a8);
  frontFace(at, mesh, 0, width, 0, 3.18, 0, 0xded9d0);
  mesh.withFinish("screen", () => frontFace(at, mesh, 0, width, 3.18, top, -lip, 0xebece9));
  for (const u of [0, width]) mesh.quad(at(u,3.18,0), at(u,top,0), at(u,top,-lip), at(u,3.18,-lip), 0xd2d4cf);
  mesh.quad(at(0,3.18,0), at(width,3.18,0), at(width,3.18,-lip), at(0,3.18,-lip), 0xbdbab2);
  for (const y of [1.1,2.2]) frontFace(at,mesh,0,width,y,y+0.015,-0.012,0xb0aaa0);
  const n = Math.round(width/0.95);
  for (let i=1; i<n; i++) frontFace(at,mesh,width*i/n,width*i/n+0.014,0,3.18,-0.014,0xb5b1aa);
  const center = end === johnFront[2].x ? width/2 : 1.27;
  for (const y of [0.48, 4.32, 8.75, 13.18]) {
    const depth = y < 3 ? -0.036 : -lip - 0.018;
    frontFace(at,mesh,center-0.39,center+0.39,y-0.08,y+2.02,depth,0xb1afa5);
    frontFace(at,mesh,center-0.32,center+0.32,y,y+1.94,depth-0.02,0x486575);
    frontFace(at,mesh,center-0.32,center+0.32,y+0.43,y+0.49,depth-0.03,0xb8bfc0);
  }
}

export function drawMuseumArc(mesh: WorldMesh, at: Frame, start: WorldPoint, width: number, height: number) {
  const sill = 3.18;
  frontFace(at,mesh,0,width,0,sill,0,0xcac7bb);
  if (start === museumArc[0]) {
    frontFace(at,mesh,0,width,0.46,2.51,-0.025,0x354d52);
    for (let x=0; x<width; x+=1.08) frontFace(at,mesh,x,x+0.055,0.46,2.51,-0.05,0x9baaa9);
  }
  frontFace(at,mesh,0,width,sill,height,0,0x668891);
  frontFace(at,mesh,0,width,sill-0.12,sill+0.08,-0.09,0xe3e0d7);
  const bays = Math.max(1,Math.round(width/1.32));
  for(let i=0;i<bays;i++){
    const a = i*width/bays, b = (i+1)*width/bays;
    frontFace(at,mesh,a,a+0.044,sill,height,-0.03,0x4a6067);
    for(let y=sill;y<height-1;y+=4.43){
      const t = Math.min(y+4.43,height);
      mesh.quad(at(a,y,-0.04),at(a+0.043,y,-0.04),at(b,t,-0.04),at(b-0.043,t,-0.04),0x9eb4b6);
    }
  }
  for(const y of [7.61,12.04,16.47]) frontFace(at,mesh,0,width,y,y+0.085,-0.05,0x395561);
}

// A second overhead link, separate from the east link to Daniel. No
// solid box at grade: the outdoor path remains open below the glazing.
export function drawSouthLink(mesh: WorldMesh, top: number) {
  const a = museumArc[4], b = johnFront[4];
  const at = frame(a.x,a.z,-Math.atan2(b.z-a.z,b.x-a.x));
  const w = Math.hypot(b.z-a.z,b.x-a.x);
  mesh.box(at,w/2,3.52,1.08,w+0.36,top-3.52,2.16,0x547783);
  mesh.quad(at(-0.18,3.52,0),at(w+0.18,3.52,0),at(w+0.18,3.52,2.16),at(-0.18,3.52,2.16),0xbcbfbb);
  for (const face of [-0.04,2.2]) {
    for(let i=0;i<=6;i++) frontFace(at,mesh,w*i/6-0.024,w*i/6+0.024,3.52,top,face,0x283e49);
    for (const y of [3.52,7.61,12.04,16.47]) {
      frontFace(at,mesh,0,w,y,y+0.34,face,0x354450);
      frontFace(at,mesh,0,w,y+2.63,y+2.69,face,0x324a55);
    }
  }
}

// VR 35 (upper plaza and sunken court) and 1212020638 show a rust-red
// screen through the opening. It is on the far wall, not in the passage.
export function drawCourtScreen(mesh: WorldMesh, at: Frame) {
  const red = 0xa7432b;
  mesh.quad(at(5.1,0.32,-0.22),at(1.15,12.8,-0.22),
    at(3.44,12.8,-0.22),at(7.39,0.32,-0.22),red);
  for (const y of [0.32,4.75,9.18]) {
    const left = 6.93 - 0.316 * y;
    frontFace(at,mesh,left-0.38,16.1,y,y+0.96,-0.18,red);
    frontFace(at,mesh,left-1.2,16.1,y+3.1,y+4.43,-0.18,red);
    frontFace(at,mesh,13.5,16.1,y+0.96,y+3.1,-0.18,red);
    for (let u=left; u<13.5; u+=0.56)
      frontFace(at,mesh,u,u+0.048,y+0.96,y+3.1,-0.18,0x414549);
  }
}
