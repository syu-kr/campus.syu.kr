import type { ComponentProps } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RoommateMenuLink } from "./RoommateMenuLink";

const DISABLED = "ga-disable-G-SD8QFQWFVQ";
const analyticsWindow = window as Window & { [DISABLED]?: boolean };

vi.mock("next/link", () => ({
  default: ({ children, href, onClick, onNavigate }: ComponentProps<"a"> & {
    onNavigate?: (event: { preventDefault: () => void }) => void;
  }) => (
    <a href={href} onClick={(event) => {
      onClick?.(event);
      if (!event.defaultPrevented && event.button === 0 &&
          !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        onNavigate?.({ preventDefault: () => event.preventDefault() });
      }
      event.preventDefault();
    }}>{children}</a>
  ),
}));

afterEach(() => { delete analyticsWindow[DISABLED]; });

it.each([{ ctrlKey: true }, { metaKey: true }, { button: 1 }])(
  "does not hold the current page's analytics when opening another tab (%j)",
  (modifier) => {
    render(<RoommateMenuLink href="/campus/roommates">룸메이트</RoommateMenuLink>);
    fireEvent.click(screen.getByRole("link"), modifier);
    expect(analyticsWindow[DISABLED]).toBeUndefined();
  },
);

it("pauses for same-tab navigation and respects a caller cancellation", () => {
  const { rerender } = render(
    <RoommateMenuLink href="/campus/roommates" onNavigate={(event) => event.preventDefault()}>룸메이트</RoommateMenuLink>,
  );
  fireEvent.click(screen.getByRole("link"));
  expect(analyticsWindow[DISABLED]).toBeUndefined();
  rerender(<RoommateMenuLink href="/campus/roommates">룸메이트</RoommateMenuLink>);
  fireEvent.click(screen.getByRole("link"));
  expect(analyticsWindow[DISABLED]).toBe(true);
});
