import { expect, it, vi } from "vitest";
import { rotaryCurbLetters } from "./scienceThreeParking";
import { createLabelAtlas, type WorldLabel } from "./worldLabels";

it.each([16384, 8192, 4096, 2048])("fits the 261 campus tiles on a %i px GPU and samples the drawn cells", limit => {
  const ctx = { measureText: () => ({ width: 95, actualBoundingBoxAscent: 80, actualBoundingBoxDescent: 8 }),
    save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn(), fillText: vi.fn() };
  const context = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ctx as unknown as CanvasRenderingContext2D);
  try {
    const labels = Array.from({ length: 261 }, (_, i): WorldLabel => ({
      text: String(i), center: [i, 2, 1], right: [1, 0], width: 4, height: 1, color: "#fff",
    }));
    const { canvas, vertices } = createLabelAtlas([...labels, labels[0]], limit);
    expect([canvas.width, canvas.height]).toEqual([Math.min(4096, limit), Math.min(4096, limit)]);
    expect(ctx.fillText).toHaveBeenCalledTimes(labels.length);
    expect(vertices.slice(-30)).toEqual(vertices.slice(0, 30));
    const [sx, sy] = ctx.scale.mock.calls[0];
    for (const i of [0, 7, 8, 255, 256, 260]) {
      const [x, y] = ctx.translate.mock.calls[i];
      const off = i * 30;
      expect((vertices[off+3] + vertices[off+13]) / 2).toBeCloseTo(x * sx / canvas.width, 6);
      expect((vertices[off+4] + vertices[off+14]) / 2).toBeCloseTo(y * sy / canvas.height, 6);
      expect(vertices[off] + 2).toBe(i);
    }
    expect(vertices.every((v, i) => i % 5 < 3 || (v >= 0 && v <= 1))).toBe(true);
  } finally {
    context.mockRestore();
  }
});

it("lays the rotary lettering flat with opposite reading directions at the two curbs", () => {
  const ctx = { measureText: () => ({ width: 95, actualBoundingBoxAscent: 80, actualBoundingBoxDescent: 8 }),
    save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn(), fillText: vi.fn() };
  const context = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ctx as unknown as CanvasRenderingContext2D);
  try {
    const { vertices } = createLabelAtlas(rotaryCurbLetters);
    const runs = [1, -1].map(sign => rotaryCurbLetters.filter(l => l.right[0] * sign > 0)
      .sort((a, b) => sign * (b.center[2] - a.center[2])).map(l => l.text).join(""));
    expect(runs).toEqual(["어린이집정차구역우체국", "유치원정차구역"]);
    rotaryCurbLetters.forEach(({ center, right, height }, i) => {
      const off = i * 30;
      for (let v = off; v < off + 30; v += 5) expect(vertices[v + 1]).toBeCloseTo(center[1], 4);
      expect(vertices[off+12] - vertices[off+7]).toBeCloseTo(right[0] * height, 3);
    });
  } finally {
    context.mockRestore();
  }
});

it("places non-mirrored lettering on the front of a sign, with a separate atlas cell for each inscription", () => {
  const ctx = { measureText: () => ({ width: 210, actualBoundingBoxAscent: 78, actualBoundingBoxDescent: 12 }),
    save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn(), fillText: vi.fn() };
  const context = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ctx as unknown as CanvasRenderingContext2D);
  try {
    const face: WorldLabel = { text: "삼육대학교", center: [2, 3, 5], right: [0, 1], width: 4, height: 1, color: "white" };
    const { canvas, vertices } = createLabelAtlas([face, { ...face, text: "정문" }, { ...face, center: [10, 1, 0] }]);
    expect(ctx.fillText.mock.calls.map(([text]) => text)).toEqual(["삼육대학교", "정문"]);
    expect(Array.from(vertices.slice(0, 3))).toEqual([2, 2.5, 3]);
    expect(Array.from(vertices.slice(5, 8))).toEqual([2, 2.5, 7]);
    expect(Array.from(vertices.slice(10, 13))).toEqual([2, 3.5, 7]);
    expect(vertices[13]).toBeGreaterThan(vertices[3]);
    expect(vertices[14]).toBeLessThan(vertices[4]);
    expect(vertices[33]).toBeGreaterThan(vertices[13]);
    expect(vertices[63]).toBe(vertices[3]);
    expect(Number.isInteger(Math.log2(canvas.width)) && Number.isInteger(Math.log2(canvas.height))).toBe(true);
  } finally {
    context.mockRestore();
  }
});

it("paints one staggered brick tile for matching facade patches without text rendering", () => {
  const ctx = { fillRect: vi.fn(), fillText: vi.fn() };
  const context = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ctx as unknown as CanvasRenderingContext2D);
  try {
    const patch: WorldLabel = { text: "", surface: "brickwork", center: [0, 1.5, 0], right: [1, 0], width: 3, height: 3, color: "#896b5f" };
    const { vertices } = createLabelAtlas([patch, { ...patch, center: [0, 4.5, 0] }]);
    expect(ctx.fillText).not.toHaveBeenCalled();
    const bricks = ctx.fillRect.mock.calls.slice(1);
    const firstRow = bricks.filter(([, y]) => y === bricks[0][1]);
    const secondRow = bricks.filter(([, y]) => y === bricks[firstRow.length][1]);
    expect(secondRow.length).toBe(firstRow.length + 1);
    expect(secondRow[0][2]).toBeLessThan(firstRow[0][2]);
    expect(vertices[3]).toBe(vertices[33]);
    expect(vertices[4]).toBe(vertices[34]);
  } finally {
    context.mockRestore();
  }
});

it("maps the full shared window texture onto bays of different widths", () => {
  const ctx = { fillRect: vi.fn() };
  const context = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ctx as unknown as CanvasRenderingContext2D);
  try {
    const window: WorldLabel = { text: "", surface: "window", center: [0, 1.5, 0], right: [1, 0], width: 2, height: 1.2, color: "#252523" };
    const { vertices } = createLabelAtlas([window, { ...window, center: [4, 1.5, 0], width: 3 }]);
    expect(ctx.fillRect).toHaveBeenCalledTimes(10);
    expect(Array.from(vertices.slice(3, 5))).toEqual(Array.from(vertices.slice(33, 35)));
    expect(Array.from(vertices.slice(8, 10))).toEqual(Array.from(vertices.slice(38, 40)));
    expect(vertices[35] - vertices[30]).toBe(3);
  } finally {
    context.mockRestore();
  }
});
