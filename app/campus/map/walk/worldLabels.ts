import type { Vertex } from "./worldMesh";
import type { WorldPoint } from "./campusWorld";
import { terrainHeight } from "./terrain";

export type WorldLabel = {
  text: string;
  center: Vertex;
  groundAnchor?: WorldPoint;
  right: [number, number];
  width: number;
  height: number;
  color: string;
  mirrorText?: boolean;
  onPavement?: boolean;
  font?: "serif" | "sans-serif";
  surface?: "brickwork" | "window" | "barredWindow" | "glassStrip" | "brickDiamond" | "clockFace";
};

function paintBrickwork(ctx: CanvasRenderingContext2D, label: WorldLabel, x: number, y: number, w: number, h: number) {
  const course = h * 0.12 / label.height, brick = w * 0.25 / label.width;
  const shades = ["#996c61", "#a47769", "#97695d", "#9f7164", "#a17365"];
  ctx.fillStyle = label.color;
  ctx.fillRect(x, y, w, h);
  for (let row = 0; row * course < h; row++) {
    const top = row * course + 0.065 * course;
    const height = Math.min(course * 0.865, h - top);
    if (height <= 0) break;
    const offset = row % 2 ? -brick / 2 : 0;
    for (let col = 0, left = offset; left < w; col++, left += brick) {
      const start = Math.max(0, left + brick * 0.025), end = Math.min(w, left + brick * 0.96);
      if (end <= start) break;
      ctx.fillStyle = shades[(row * 7 + col * 3 + row * col) % shades.length];
      ctx.fillRect(x + start, y + top, end - start, height);
    }
  }
}

function paintSurface(ctx: CanvasRenderingContext2D, label: WorldLabel, x: number, y: number, w: number, h: number) {
  const rect = (u: number, v: number, width: number, height: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + w * u, y + h * v, w * width, h * height);
  };
  switch (label.surface) {
    case "brickwork":
      paintBrickwork(ctx, label, x, y, w, h);
      break;
    case "window":
    case "barredWindow": {
      rect(0, 0, 1, 1, "#252523");
      for (const [i, color] of ["#355b58", "#27504d", "#4b7069", "#335450"].entries()) {
        const u = 0.025 + i * 0.24;
        rect(u, 0.10, 0.224, 0.80, color);
        rect(u, 0.16, 0.224, 0.14, "#587872");
      }
      rect(0.022, 0.89, 0.956, 0.045, "#74766e");
      if (label.surface === "barredWindow") {
        for (let post = 1; post <= 12; post++) rect(post / 13, 0.04, 0.009, 0.92, "#92958a");
        for (const v of [0.23, 0.73]) rect(0.025, v, 0.95, 0.035, "#84897e");
      }
      break;
    }
    case "glassStrip": {
      rect(0, 0, 1, 1, label.color);
      const colors = ["#376361", "#457570", "#4c7f77", "#396b63", "#2e6659", "#3f7366", "#285c50"];
      const offset = label.color === "#477b73" ? 2 : 0;
      for (const [row, color] of colors.entries()) {
        rect(0.018, (row + 0.02) / 7, 0.964, 0.135, colors[(row + offset) % colors.length] ?? color);
        rect(0.018, (row + 0.02) / 7, 0.27, 0.135, color);
        if (row > 0) rect(0, row / 7 - 0.007, 1, 0.018, "#bac3b5");
      }
      rect(0, 0, 0.015, 1, "#759183");
      break;
    }
    case "clockFace": {
      const radius = h * 0.48;
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      for (const [scale, color] of [[1, "#586669"], [0.88, label.color]] as const) {
        ctx.beginPath();
        ctx.arc(0, 0, radius * scale, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.strokeStyle = "#263330";
      ctx.lineCap = "round";
      ctx.lineWidth = h * 0.022;
      for (let hour = 0; hour < 12; hour++) {
        const a = hour * Math.PI / 6, inner = hour % 3 === 0 ? 0.61 : 0.74;
        const dx = Math.sin(a) * radius, dy = -Math.cos(a) * radius;
        ctx.beginPath();
        ctx.moveTo(dx * inner, dy * inner);
        ctx.lineTo(dx * 0.80, dy * 0.80);
        ctx.stroke();
      }
      ctx.lineWidth = h * 0.034;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.33, -radius * 0.35);
      ctx.lineTo(0, 0);
      ctx.lineTo(radius * 0.48, -radius * 0.51);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case "brickDiamond":
      ctx.strokeStyle = label.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.07, y + h / 2);
      ctx.lineTo(x + w / 2, y + h * 0.12);
      ctx.lineTo(x + w * 0.93, y + h / 2);
      ctx.lineTo(x + w / 2, y + h * 0.88);
      ctx.closePath();
      ctx.stroke();
      break;
  }
}

// Faces share one texture and one draw call. Facade tiles reuse the same atlas as signs.
export function createLabelAtlas(labels: readonly WorldLabel[], maxTextureSize = 4096) {
  const canvas = document.createElement("canvas");
  const keys = labels.map(label => {
    if (label.surface === "brickwork") return [label.surface, label.color, label.width, label.height].join("|");
    if (label.surface) return [label.surface, label.color].join("|");
    return [label.text, label.font, label.color, label.onPavement ? "road" : label.width / label.height].join("|");
  });
  const unique = [...new Set(keys)];
  // Four columns would need a 16384px texture for the 261 distinct tiles.
  // Pack eight across and fit only the occupied rows into the power-of-two canvas.
  const cellWidth = 512, cellHeight = 128;
  const columns = unique.length > 128 ? 8 : unique.length > 16 ? 4 : 2;
  const rows = Math.ceil(unique.length / columns);
  const limit = 2 ** Math.floor(Math.log2(Math.min(4096, maxTextureSize)));
  const width = columns * cellWidth;
  canvas.width = Math.min(width, limit);
  canvas.height = Math.min(cellHeight * 2 ** Math.ceil(Math.log2(Math.max(1, rows))), limit);
  const height = Math.max(canvas.height, rows * cellHeight);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Cannot draw campus signage");
  if (width !== canvas.width || height !== canvas.height) ctx.scale(canvas.width / width, canvas.height / height);
  const vertices: number[] = [];
  labels.forEach((label, index) => {
    const slot = unique.indexOf(keys[index]);
    const ratio = label.onPavement ? 1 : label.width / label.height;
    const panel = label.surface && label.surface !== "brickwork" && label.surface !== "clockFace";
    const h = panel ? cellHeight - 12 : Math.min(cellHeight - 12, (cellWidth - 12) / ratio);
    // The glass facets are tall and narrow. A wider tile would blur the
    // horizontal mullions when the mipmap is selected by the short axis.
    const w = label.surface === "glassStrip" ? 52 : panel ? cellWidth - 12 : h * ratio;
    const cx = (slot % columns + 0.5) * cellWidth;
    const cy = (Math.floor(slot / columns) + 0.5) * cellHeight;
    if (index === keys.indexOf(keys[index])) {
      if (label.surface) {
        paintSurface(ctx, label, cx - w / 2, cy - h / 2, w, h);
      } else {
        const family = label.font === "serif" ? 'Georgia, "Batang", serif' : '"Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
        ctx.font = "700 100px " + family;
        ctx.textAlign = "center";
        const metrics = ctx.measureText(label.text);
        const ascent = metrics.actualBoundingBoxAscent, descent = metrics.actualBoundingBoxDescent;
        const scale = Math.min(w / Math.max(1, metrics.width), h / Math.max(1, ascent + descent));
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.fillStyle = label.color;
        ctx.fillText(label.text, 0, (ascent - descent) / 2);
        ctx.restore();
      }
    }

    // Canvas row zero is uploaded at v=0. The top of each sign samples that same row.
    const [x, localY, z] = label.center;
    const y = localY + (label.groundAnchor ? terrainHeight(label.groundAnchor.x, label.groundAnchor.z) : 0);
    for (const [horizontal, vertical] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const dx = horizontal * label.width / 2;
      const dy = vertical * label.height / 2;
      // A square atlas glyph can be stretched along the direction of travel.
      const px = x + label.right[0] * dx - (label.onPavement ? label.right[1] * dy : 0);
      const pz = z + label.right[1] * dx + (label.onPavement ? label.right[0] * dy : 0);
      vertices.push(px, label.onPavement ? localY + terrainHeight(px, pz) : y + dy, pz,
        (cx + (label.mirrorText ? -horizontal : horizontal) * w / 2) / width, (cy - vertical * h / 2) / height);
    }
  });
  return { canvas, vertices: new Float32Array(vertices) };
}
