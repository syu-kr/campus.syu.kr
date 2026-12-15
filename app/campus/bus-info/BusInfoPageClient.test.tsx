import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { getDictionary } from "@/lib/i18n";
import BusInfoPageClient from "./BusInfoPageClient";

vi.mock("./ShuttleSection", () => ({ default: () => <p>Shuttle content</p> }));
vi.mock("./PublicTransitSection", () => ({ default: () => <p>Transit content</p> }));
vi.mock("next/navigation", () => ({
  // Simulate a router whose snapshot has not caught up with the first click.
  useSearchParams: () => new URLSearchParams("lang=en"),
}));
beforeEach(() => { window.history.replaceState(null, "", "/campus/bus-info?lang=en"); });

function busPage() {
  return <BusInfoPageClient initialData={{
    buses: [],
    specialPeriods: { specialPeriods: [], semesterPeriods: [], vacationPeriods: [] },
    holidays: { schemaVersion: 1, sourceUrl: "", lastSuccessAt: null, years: [], holidays: [] },
    nowISO: "2026-10-18T00:00:00+09:00",
  }} />;
}

it("announces the selected bus category and updates it with the visible panel", () => {
  render(busPage());
  const text = getDictionary("ko").pages.busInfo;
  const shuttle = screen.getByRole("link", { name: text.shuttleTab });
  const transit = screen.getByRole("link", { name: text.publicTransitTab });
  expect(shuttle).toHaveAttribute("aria-current", "page");
  expect(transit).not.toHaveAttribute("aria-current");
  expect(screen.getByText("Shuttle content")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: text.shuttleTab })).toHaveAttribute("data-bus-view", "shuttle");

  fireEvent.click(transit);
  expect(window.location.search).toContain("tab=public-transit");
  expect(window.location.search).toContain("lang=en");
  expect(shuttle).not.toHaveAttribute("aria-current");
  expect(transit).toHaveAttribute("aria-current", "page");
  expect(screen.getByText("Transit content")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: text.publicTransitTab })).toHaveAttribute("data-bus-view", "public-transit");
  expect(screen.queryByText("Shuttle content")).not.toBeInTheDocument();

  fireEvent.click(shuttle);
  expect(shuttle).toHaveAttribute("aria-current", "page");
  expect(screen.getByText("Shuttle content")).toBeInTheDocument();
});

it("restores the bus view from a shared URL without touching the selected stop", () => {
  window.history.replaceState(null, "", "/campus/bus-info?tab=public-transit&stop=humun-down&lang=en");
  render(busPage());
  expect(screen.getByText("Transit content")).toBeInTheDocument();
  expect(window.location.search).toContain("stop=humun-down");
});

it("renders preview content while preserving M3 transport tabs and URL state", () => {
  const preview = () => <BusInfoPageClient shuttleContent={<p>Preview arrivals</p>} />;
  render(preview());
  expect(screen.getByText("Preview arrivals")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: getDictionary("ko").pages.busInfo.publicTransitTab }));
  expect(screen.getByText("Transit content")).toBeInTheDocument();
  expect(screen.queryByText("Preview arrivals")).not.toBeInTheDocument();
  expect(window.location.search).toContain("lang=en");
});

it("provides a native URL before hydration and preserves the current path, stop and hash after hydration", () => {
  window.history.replaceState(null, "", "/en/campus/bus-info?stop=humun-down&keep=3#departures");
  render(busPage());
  const link = screen.getByRole("link", { name: getDictionary("ko").pages.busInfo.publicTransitTab });
  expect(link).toHaveAttribute("href", "?stop=humun-down&keep=3&tab=public-transit");
  fireEvent.click(link);
  expect(window.location.pathname + window.location.search + window.location.hash)
    .toBe("/en/campus/bus-info?stop=humun-down&keep=3&tab=public-transit#departures");
});

it("synchronizes history navigation without waiting for a router rerender", () => {
  render(busPage());
  act(() => {
    window.history.replaceState(null, "", "?tab=public-transit&stop=humun-down");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(screen.getByText("Transit content")).toBeInTheDocument();
  const shuttle = screen.getByRole("link", { name: getDictionary("ko").pages.busInfo.shuttleTab });
  expect(shuttle).toHaveAttribute("href", "?tab=shuttle&stop=humun-down");
  fireEvent.click(shuttle);
  expect(screen.getByText("Shuttle content")).toBeInTheDocument();
  expect(window.location.search).toBe("?tab=shuttle&stop=humun-down");
});
