import { afterEach, expect, it, vi } from "vitest";
import { createWalkRenderer } from "./renderer";
import { startWalk, type WalkCheckpoint } from "./walkControls";
import type { Destination } from "./campusWorld";

vi.mock("./renderer", () => ({ createWalkRenderer: vi.fn() }));
vi.mock("./walkSurface", () => ({ pavementHeightAt: (x: number) => x >= 1 ? 0.15 : 0 }));
vi.mock("./campusGround", () => ({
  moveOnCampus: (p: { x: number; z: number }, dx: number, dz: number) => ({ x: p.x + dx, z: p.z + dz }),
}));
vi.mock("./campusWorld", () => {
  const landmarks = { gate: { x: 0, z: 0 }, hall: { x: -30, z: 0 }, library: { x: 30, z: 0 },
    practice: { x: 0, z: 60 }, eastGate: { x: 0, z: -60 } };
  return { landmarks, destinations: ["hall", "library", "practice", "eastGate"],
    startingView: (place?: keyof typeof landmarks) => ({ ...landmarks[place ?? "gate"], yaw: 0, pitch: 0.045 }) };
});

const disposeAfter: (() => void)[] = [];
afterEach(() => {
  for (const dispose of disposeAfter.splice(0)) dispose();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup(from?: Destination, resume?: WalkCheckpoint) {
  const draw = vi.fn(), report = vi.fn();
  vi.mocked(createWalkRenderer).mockReturnValue({ draw, dispose: vi.fn() });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const frames = new Map<number, FrameRequestCallback>();
  let now = 0, id = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (token: number) => frames.delete(token));
  const canvas = document.createElement("canvas");
  const controls = startWalk(canvas, report, from, resume);
  disposeAfter.push(controls.dispose);
  function advance(count: number) {
    for (let i = 0; i < count; i++) {
      now += 16;
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach(callback => callback(now));
    }
  }
  return { controls, canvas, report, advance, draw, camera: () => draw.mock.lastCall![0] };
}

it("resumes the exact view and visits after context loss without replaying held input", () => {
  const prior = setup("hall");
  prior.canvas.setPointerCapture = vi.fn();
  prior.canvas.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, clientX: 5, clientY: 10 }));
  prior.canvas.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: 80, clientY: 45 }));
  prior.controls.setStick(0, 1);
  prior.advance(45);
  const checkpoint = prior.controls.checkpoint();
  prior.controls.dispose();
  const resumed = setup("hall", checkpoint);
  resumed.advance(20);
  expect(resumed.camera()).toEqual(prior.camera());
  expect(resumed.camera().yaw).toBeCloseTo(0.375);
  expect(resumed.camera().pitch).toBeCloseTo(-0.13);
  expect(resumed.report.mock.lastCall![0]).toMatchObject({ near: null, visited: ["hall"] });
  resumed.controls.reset();
  expect(resumed.camera()).toMatchObject({ x: -30, z: 0, yaw: 0, pitch: 0.045 });
  expect(resumed.report.mock.lastCall![0]).toMatchObject({ near: "hall", visited: ["hall"] });
});

it("releases input, observer and renderer when the first draw fails", () => {
  const dispose = vi.fn(), disconnect = vi.fn(), schedule = vi.fn();
  vi.mocked(createWalkRenderer).mockReturnValueOnce({
    draw() { throw new Error("First draw failed"); }, dispose,
  });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect = disconnect; });
  vi.stubGlobal("requestAnimationFrame", schedule);
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  const canvas = document.createElement("canvas");
  expect(() => startWalk(canvas, vi.fn())).toThrow("First draw failed");
  expect(disconnect).toHaveBeenCalledTimes(1);
  expect(dispose).toHaveBeenCalledTimes(1);
  const key = new KeyboardEvent("keydown", { code: "ArrowUp", bubbles: true, cancelable: true });
  document.body.dispatchEvent(key);
  expect(key.defaultPrevented).toBe(false);
  expect(schedule).not.toHaveBeenCalled();
});

it("steps up and down a curb smoothly and settles at the support height after a single step", () => {
  const { controls, camera, advance } = setup();
  controls.step("stepRight");
  advance(1);
  expect(camera().pavement).toBeGreaterThan(0);
  expect(camera().pavement).toBeLessThan(0.15);
  advance(30);
  expect(camera().pavement).toBe(0.15);
  controls.step("stepLeft");
  advance(1);
  expect(camera().pavement).toBeGreaterThan(0);
  expect(camera().pavement).toBeLessThan(0.15);
  advance(30);
  expect(camera().pavement).toBe(0);
});

it("walks freely in either landmark order, reports spatial visits and resets to the gate", () => {
  const { controls, report } = setup();
  for (let i = 0; i < 30; i++) controls.step("stepRight");
  expect(report.mock.lastCall![0]).toMatchObject({ near: "library", visited: ["library"] });
  expect(report.mock.lastCall![0].x).toBeCloseTo(30);
  for (let i = 0; i < 60; i++) controls.step("stepLeft");
  expect(report.mock.lastCall![0]).toMatchObject({ near: "hall", visited: ["library", "hall"] });
  expect(report.mock.lastCall![0].x).toBeCloseTo(-30);
  controls.reset();
  expect(report.mock.lastCall![0]).toEqual({ x: 0, z: 0, yaw: 0, near: null, visited: [] });
});

it("starts at the east gate, visits the practice building and resets to the same entrance", () => {
  const { controls, report } = setup("eastGate");
  expect(report.mock.lastCall![0]).toMatchObject({ near: "eastGate", visited: ["eastGate"] });
  for (let i = 0; i < 120; i++) controls.step("forward");
  expect(report.mock.lastCall![0]).toMatchObject({ near: "practice", visited: ["eastGate", "practice"] });
  controls.reset();
  expect(report.mock.lastCall![0]).toMatchObject({ near: "eastGate", visited: ["eastGate"] });
});

it("preserves analog strength, caps diagonal speed and stops on interrupt", () => {
  const { controls, advance, camera, report } = setup();
  controls.setStick(0, 1);
  advance(60);
  const straight = camera().z;
  expect(straight).toBeGreaterThan(5);
  expect(report.mock.calls.length).toBeLessThan(12);
  controls.reset();
  controls.setStick(0, 0.5);
  advance(60);
  expect(camera().z).toBeCloseTo(straight / 2);
  controls.reset();
  controls.setStick(1, 1);
  advance(60);
  expect(Math.hypot(camera().x, camera().z)).toBeCloseTo(straight);
  controls.setStick(0, 0);
  advance(20);
  const stopped = camera();
  expect(Math.hypot(stopped.x, stopped.z) - straight).toBeLessThan(0.23);
  controls.setStick(-1, 0);
  window.dispatchEvent(new Event("blur"));
  advance(30);
  expect(camera()).toEqual(stopped);
});

it("rotates with a second touch while the stick moves, then walks in the new viewing direction", () => {
  const { controls, advance, canvas, camera, draw } = setup();
  canvas.setPointerCapture = vi.fn();
  vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 200, 100));
  function touch(type: string, id: number, x: number) {
    canvas.dispatchEvent(new PointerEvent(type, { pointerType: "touch", pointerId: id, clientX: x, clientY: 40 }));
  }
  controls.setStick(0, 1);
  touch("pointerdown", 1, 20);
  touch("pointerdown", 2, 120);
  touch("pointermove", 1, 70);
  touch("pointermove", 2, 140);
  touch("pointermove", 2, 160);
  touch("pointermove", 2, 180);
  touch("pointerup", 2, 180);
  expect(draw).toHaveBeenCalledTimes(1);
  advance(1);
  expect(draw).toHaveBeenCalledTimes(2);
  advance(29);
  expect(camera().yaw).toBeCloseTo(0.3);
  expect(camera().x).toBeGreaterThan(0);
  expect(camera().z).toBeGreaterThan(camera().x);
  controls.reset();
  document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", bubbles: true }));
  advance(40);
  document.body.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyD", bubbles: true }));
  advance(20);
  expect(camera().x).toBeGreaterThan(3);
  expect(camera().z).toBe(0);
});

it("paints the final drag at rest once and never paints queued input after disposal", () => {
  const { controls, canvas, camera, draw, advance, report } = setup();
  canvas.setPointerCapture = vi.fn();
  function pointer(type: string, x: number) {
    canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: 30 }));
  }
  pointer("pointerdown", 15);
  pointer("pointermove", 35);
  pointer("pointermove", 55);
  pointer("pointerup", 55);
  advance(10);
  expect(draw).toHaveBeenCalledTimes(2);
  expect(camera().yaw).toBeCloseTo(0.2);
  expect(report.mock.lastCall![0].yaw).toBeCloseTo(0.2);
  pointer("pointerdown", 55);
  pointer("pointermove", 80);
  controls.dispose();
  advance(3);
  expect(draw).toHaveBeenCalledTimes(2);
});
