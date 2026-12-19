import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { WalkJoystick } from "./WalkJoystick";

it("preserves analog speed, tracks a single thumb, and releases on cancellation", () => {
  const move = vi.fn();
  render(<WalkJoystick label="Move" onMove={move} />);
  const stick = screen.getByRole("group", { name: "Move" });
  stick.setPointerCapture = vi.fn();
  vi.spyOn(stick, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 100));
  function pointer(type: string, id: number, x: number, y: number) {
    const event = new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y });
    Object.defineProperty(event, "pointerId", { value: id });
    fireEvent(stick, event);
  }
  pointer("pointerdown", 1, 50, 50);
  pointer("pointermove", 1, 66, 50);
  expect(move.mock.lastCall?.[0]).toBeCloseTo(4 / 9);
  pointer("pointermove", 1, 100, 0);
  expect(move.mock.lastCall?.[0]).toBeCloseTo(Math.SQRT1_2);
  expect(move.mock.lastCall?.[1]).toBeCloseTo(Math.SQRT1_2);
  const count = move.mock.calls.length;
  pointer("pointerdown", 2, 10, 10);
  pointer("pointerup", 2, 10, 10);
  expect(move).toHaveBeenCalledTimes(count);
  pointer("pointercancel", 1, 100, 0);
  expect(move).toHaveBeenLastCalledWith(0, 0);
  pointer("pointermove", 1, 50, 5);
  expect(move).toHaveBeenCalledTimes(count + 1);
});
