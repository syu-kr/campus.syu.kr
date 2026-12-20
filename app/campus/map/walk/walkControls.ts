import { destinations, landmarks, startingView, type Destination, type WorldPoint } from "./campusWorld";
import { moveOnCampus } from "./campusGround";
import { createWalkRenderer } from "./renderer";
import { pavementHeightAt } from "./walkSurface";
import { arrivalRadius } from "./stops";

type WalkAction = "forward" | "backward" | "stepLeft" | "stepRight" | "turnLeft" | "turnRight";
export type WalkPosition = {
  x: number; z: number; yaw: number; near: Destination | null; visited: readonly Destination[];
};
export type WalkCheckpoint = Omit<WalkPosition, "near"> & { pitch: number };

const keys: Record<string, WalkAction> = {
  KeyW: "forward", ArrowUp: "forward", KeyS: "backward", ArrowDown: "backward",
  KeyA: "stepLeft", KeyD: "stepRight", ArrowLeft: "turnLeft", ArrowRight: "turnRight",
};
const speed = 7;

export function nearbyDestination(position: WorldPoint) {
  let near: Destination | null = null, nearest = Infinity;
  for (const id of destinations) {
    const distance = Math.hypot(position.x - landmarks[id].x, position.z - landmarks[id].z);
    if (distance <= Math.min(nearest, arrivalRadius(id))) { near = id; nearest = distance; }
  }
  return near;
}

export function startWalk(canvas: HTMLCanvasElement, onPosition: (value: WalkPosition) => void,
  from?: Destination, resume?: WalkCheckpoint) {
  const held = new Set<string>();
  const initial = startingView(from);
  const view = resume ?? initial;
  let position: WorldPoint = { x: view.x, z: view.z };
  let pavement = pavementHeightAt(position.x, position.z);
  let { yaw, pitch } = view;
  let stickRight = 0, stickForward = 0, velocityX = 0, velocityZ = 0;
  let visited: readonly Destination[] = resume?.visited ?? [], lastNear: Destination | null = null;
  let frame = 0, lastTick = 0, lastReport = -Infinity;
  let drag: { id: number; x: number; y: number } | null = null;

  function draw(forceReport = false) {
    renderer.draw({ ...position, yaw, pitch, pavement });
    const near = nearbyDestination(position);
    if (near && !visited.includes(near)) visited = [...visited, near];
    const now = performance.now();
    if (forceReport || near !== lastNear || now - lastReport >= 100) {
      onPosition({ ...position, yaw, near, visited });
      lastReport = now;
      lastNear = near;
    }
  }

  function tick(now: number) {
    frame = 0;
    const dt = Math.max(0, Math.min((now - lastTick) / 1000, 0.08));
    lastTick = now;
    const actions = new Set(Array.from(held, key => keys[key]));
    yaw += (Number(actions.has("turnRight")) - Number(actions.has("turnLeft"))) * dt * 1.7;
    const right = stickRight + Number(actions.has("stepRight")) - Number(actions.has("stepLeft"));
    const forward = stickForward + Number(actions.has("forward")) - Number(actions.has("backward"));
    const magnitude = Math.hypot(right, forward);
    const gain = speed / Math.max(1, magnitude);
    const acceleration = 1 - Math.exp(-dt * (magnitude ? 14 : 32));
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    velocityX += (gain * (forward * sin + right * cos) - velocityX) * acceleration;
    velocityZ += (gain * (forward * cos - right * sin) - velocityZ) * acceleration;
    if (!magnitude && Math.hypot(velocityX, velocityZ) < 0.035) velocityX = velocityZ = 0;
    if (velocityX || velocityZ) position = moveOnCampus(position, velocityX * dt, velocityZ * dt);
    const support = pavementHeightAt(position.x, position.z);
    // A short step up or down moves the body over several frames, even after the stick is released.
    pavement += (support - pavement) * (1 - Math.exp(-dt * 18));
    if (Math.abs(support - pavement) < 0.001) pavement = support;
    const active = held.size || magnitude || velocityX || velocityZ || pavement !== support;
    draw(!active && !drag);
    if (active) frame = requestAnimationFrame(tick);
  }

  function schedule() {
    if (frame) return;
    lastTick = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function setStick(right: number, forward: number) {
    if (!right && !forward && !stickRight && !stickForward) return;
    const length = Math.max(1, Math.hypot(right, forward));
    stickRight = Number.isFinite(length) ? right / length : 0;
    stickForward = Number.isFinite(length) ? forward / length : 0;
    schedule();
  }

  function step(action: WalkAction) {
    const right = Number(action === "stepRight") - Number(action === "stepLeft");
    const forward = Number(action === "forward") - Number(action === "backward");
    yaw += (Number(action === "turnRight") - Number(action === "turnLeft")) * Math.PI / 12;
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    position = moveOnCampus(position, right * cos + forward * sin, forward * cos - right * sin);
    draw(true);
    if (pavement !== pavementHeightAt(position.x, position.z)) schedule();
  }

  function stopInput() {
    held.clear();
    if (drag && canvas.hasPointerCapture?.(drag.id)) canvas.releasePointerCapture(drag.id);
    drag = null;
    stickRight = stickForward = velocityX = velocityZ = 0;
    pavement = pavementHeightAt(position.x, position.z);
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || !keys[event.code]) return;
    const target = event.target;
    if (target !== document.body && target !== canvas && !(target instanceof Element &&
        (target.matches("main, main h1") || target.closest("[data-walk-controls]")))) return;
    if (target instanceof Element && target.closest("input,select,textarea,[contenteditable=true],[role=dialog]")) return;
    event.preventDefault();
    held.add(event.code);
    schedule();
  }
  function onKeyUp(event: KeyboardEvent) { held.delete(event.code); }

  function onPointerDown(event: PointerEvent) {
    if (drag || event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    if (event.pointerType === "touch" && event.clientX < rect.left + rect.width / 2) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }
  function onPointerMove(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return;
    yaw += (event.clientX - drag.x) * 0.005;
    pitch = Math.max(-1.2, Math.min(1.2, pitch - (event.clientY - drag.y) * 0.005));
    drag.x = event.clientX;
    drag.y = event.clientY;
    // Apply every pointer delta but share the pending movement frame.
    schedule();
  }
  function endDrag(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    schedule();
  }

  const events = new AbortController();
  const options = { signal: events.signal };
  const observer = new ResizeObserver(() => draw());
  const renderer = createWalkRenderer(canvas);

  function dispose() {
    events.abort();
    stopInput();
    observer.disconnect();
    renderer.dispose();
  }

  try {
    window.addEventListener("keydown", onKeyDown, options);
    window.addEventListener("keyup", onKeyUp, options);
    window.addEventListener("blur", stopInput, options);
    document.addEventListener("visibilitychange", stopInput, options);
    canvas.addEventListener("pointerdown", onPointerDown, options);
    canvas.addEventListener("pointermove", onPointerMove, options);
    canvas.addEventListener("pointerup", endDrag, options);
    canvas.addEventListener("pointercancel", endDrag, options);
    canvas.addEventListener("lostpointercapture", endDrag, options);
    observer.observe(canvas);
    draw(true);
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    setStick, step, stopInput, dispose,
    checkpoint: (): WalkCheckpoint => ({ ...position, yaw, pitch, visited }),
    reset() {
      stopInput();
      position = { x: initial.x, z: initial.z };
      pavement = pavementHeightAt(position.x, position.z);
      yaw = initial.yaw;
      pitch = initial.pitch;
      visited = [];
      draw(true);
    },
  };
}
