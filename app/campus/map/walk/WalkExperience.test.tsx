import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { createWalkRenderer } from "./renderer";
import WalkExperience from "./WalkExperience";

const localWindowsWalkTimeout = process.platform === "win32" && !process.env.CI ? 15_000 : undefined;

vi.mock("./renderer", () => ({ createWalkRenderer: vi.fn() }));
vi.mock("./WalkMinimap", () => ({ WalkMinimap: () => null }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function renderWalk() {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const frames = new Map<number, FrameRequestCallback>();
  let token = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    frames.set(++token, cb);
    return token;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  function paint() {
    act(() => {
      const pending = Array.from(frames.values());
      frames.clear();
      for (const cb of pending) cb(performance.now());
    });
  }
  const draw = vi.fn(), dispose = vi.fn();
  vi.mocked(createWalkRenderer).mockReturnValue({ draw, dispose });
  const text = getDictionary("ko").pages.map.walk;
  const { container } = render(<WalkExperience from="fountain" />);
  return { container, text, draw, dispose, paint };
}

it("links to the map and source credits and reveals the suggested route", () => {
  const { text } = renderWalk();
  expect(screen.getByRole("link", { name: text.back })).toHaveAttribute("href", "/campus/map");
  expect(screen.getByRole("link", { name: "© OpenStreetMap contributors · ODbL" })).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
  const sourcesSummary = screen.getByText(text.sources);
  fireEvent.click(sourcesSummary);
  const sources = within(sourcesSummary.closest("details")!);
  const buildings = sources.getByRole("link", { name: "East Asian Buildings · Qian Shi et al." });
  const license = sources.getByRole("link", { name: "CC BY 4.0" });
  expect(buildings).toHaveAttribute("href", "https://zenodo.org/records/8174931");
  expect(license).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
  expect(buildings.closest("li")).toContainElement(license);
  expect(sources.getByRole("link", { name: "© Overture Maps Foundation" })).toHaveAttribute("href", "https://docs.overturemaps.org/attribution/#buildings");
  expect(sources.getByRole("link", { name: "Mapzen Terrain Tiles · USGS" })).toHaveAttribute("href", "https://registry.opendata.aws/terrain-tiles/");
  for (const name of [text.actualGate, text.practiceVr, text.eastView, text.campusVr]) {
    const link = sources.getByRole("link", { name });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
  }
  const route = screen.getByText(text.suggestedRoute);
  expect(screen.getByText(text.route)).not.toBeVisible();
  fireEvent.click(route);
  expect(screen.getByText(text.route)).toBeVisible();
}, localWindowsWalkTimeout);

it.each(["automatic", "retry"])("keeps the walk on %s WebGL recovery and still resets to the original stop", recovery => {
  const { container, text, draw, dispose, paint } = renderWalk();
  paint();
  const initial = draw.mock.lastCall![0];
  const canvas = container.querySelector("canvas")!;
  const controls = screen.getByText(text.stepControls);
  fireEvent.click(controls);
  const stepButtons = Array.from(controls.closest("details")!.querySelectorAll("button"));
  expect(stepButtons.map(button => button.textContent)).toEqual([
    text.forward, text.backward, text.stepLeft, text.stepRight, text.turnLeft, text.turnRight,
  ]);
  for (let n = 0; n < 3; ++n) fireEvent.click(stepButtons[0]);
  const walked = draw.mock.lastCall![0];
  expect(walked.z).toBeGreaterThan(initial.z + 2);
  expect(screen.getByText(text.startHere, { exact: false })).toBeVisible();
  expect(fireEvent(canvas, new Event("webglcontextlost", { cancelable: true }))).toBe(false);
  expect(dispose).toHaveBeenCalledTimes(1);
  const retry = screen.getByRole("button", { name: text.retry });
  if (recovery === "automatic") fireEvent(canvas, new Event("webglcontextrestored"));
  else fireEvent.click(retry);
  paint();
  expect(draw.mock.lastCall![0]).toEqual(walked);
  const moreStops = screen.getByRole("combobox", { name: text.moreStops });
  expect(moreStops).toBeEnabled();
  expect(within(moreStops).getByText(text.fountain + " · " + text.visited, { selector: 'option[value="fountain"]' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: text.reset }));
  expect(draw.mock.lastCall![0]).toEqual(initial);
}, localWindowsWalkTimeout);
