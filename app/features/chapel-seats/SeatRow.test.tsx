import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { lookupSeat } from "@/lib/chapel-seats/lookup";
import { SeatRow } from "./SeatRow";

afterEach(() => vi.unstubAllGlobals());

it("reveals a clipped seat after resizing without undoing manual scrolling", () => {
  let resize!: () => void;
  const observe = vi.fn();
  const disconnect = vi.fn();
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: () => void) { resize = callback; }
    observe = observe;
    disconnect = disconnect;
  });
  const result = lookupSeat("ga", "53");
  if (result.status !== "found") throw new Error("Missing reviewed seat");
  const { unmount } = render(<SeatRow seat={result.seat} />);
  const row = screen.getByRole("group");
  const selected = row.querySelector<HTMLElement>('[data-selected="true"]')!;
  expect(observe).toHaveBeenCalledWith(row);
  let width = 324;
  Object.defineProperty(row, "clientWidth", { get: () => width });
  vi.spyOn(row, "getBoundingClientRect").mockImplementation(() => new DOMRect(33, 0, width, 74));
  vi.spyOn(selected, "getBoundingClientRect").mockImplementation(() => new DOMRect(345 - row.scrollLeft, 0, 44, 52));

  resize();
  expect(row.scrollLeft).toBe(172);
  row.scrollLeft = 150;
  width = 300;
  resize();
  expect(row.scrollLeft).toBe(150);
  row.scrollLeft = 0;
  fireEvent.scroll(row);
  resize();
  expect(row.scrollLeft).toBe(0);
  width = 770;
  resize();
  expect(row.scrollLeft).toBe(0);
  width = 324;
  resize();
  expect(row.scrollLeft).toBe(172);
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});
