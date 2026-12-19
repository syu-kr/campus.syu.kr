import type { WorldPoint } from "./campusWorld";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

// Shared stacked plates on two separate poles at the Centennial and library crossings.
export function slowSign(roadSign: WorldPoint, yaw: number) {
  const sign = frame(roadSign.x, roadSign.z, yaw);
  const signRight: [number, number] = [Math.cos(yaw), -Math.sin(yaw)];
  const labels: WorldLabel[] = [
    { text: "20", center: sign(0, 2.20, -0.050), groundAnchor: roadSign, right: signRight,
      width: 0.32, height: 0.24, color: "#282821" },
    { text: "천천히", center: sign(0, 1.77, -0.050), groundAnchor: roadSign, right: signRight,
      width: 0.34, height: 0.091, color: "#282821" },
    { text: "SLOW", center: sign(0, 1.67, -0.050), groundAnchor: roadSign, right: signRight,
      width: 0.27, height: 0.071, color: "#282821" },
  ];
  function draw(mesh: WorldMesh) {
    mesh.batch("solid", roadSign);
    mesh.column(sign(0, 0.03, 0), sign(0, 2.46, 0), 0.036, 0.032, 0x9b9e93, 5, false);
    for (const [radius, depth, color] of [[0.30, -0.040, 0x9f392e], [0.245, -0.043, 0xeee9dc]]) {
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6, b = (i + 1) * Math.PI / 6;
        mesh.triangle(sign(0, 2.20, depth), sign(radius * Math.cos(a), 2.20 + radius * Math.sin(a), depth),
          sign(radius * Math.cos(b), 2.20 + radius * Math.sin(b), depth), color);
      }
    }
    mesh.triangle(sign(-0.34, 1.89, -0.040), sign(0.34, 1.89, -0.040), sign(0, 1.35, -0.040), 0x9f392e);
    mesh.triangle(sign(-0.263, 1.84, -0.043), sign(0.263, 1.84, -0.043), sign(0, 1.453, -0.043), 0xeee9dc);
  }
  return { labels, draw };
}
