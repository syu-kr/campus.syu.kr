import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import type { ContentTranslationSource, PublicContentFields } from "@/lib/content-translation";
import { getDictionary } from "@/lib/i18n";
import * as data from "../lib/mapData";
import { FacilitySearch } from "./FacilitySearch";

const { buildings } = data;
const translated = vi.hoisted(() => ({ active: false, requests: vi.fn() }));
vi.mock("@/app/components/ContentTranslation", () => ({
  PublicContentTranslation: ({ source, content, children }: { source: ContentTranslationSource; content: PublicContentFields; children: (value: { text: (field: string, fallback: string) => string; lang: string }) => ReactNode }) => {
    translated.requests(source, content);return children({ text: (field, fallback) => translated.active && field in content ? `English ${field}` : fallback, lang: translated.active ? "en-x-mtfrom-ko" : "ko" });
  },
}));
afterEach(() => { translated.active = false;translated.requests.mockClear();vi.restoreAllMocks();vi.unstubAllGlobals(); });

it("tracks room below the search field as the page and visible viewport move, only while open", () => {
  const viewport = Object.assign(new EventTarget(), { height: 640, offsetTop: 0 });
  vi.stubGlobal("visualViewport", viewport);
  const { container } = render(<FacilitySearch />);
  const search = container.firstElementChild as HTMLElement;
  const bounds = vi.spyOn(search, "getBoundingClientRect").mockReturnValue(new DOMRect(16, 211, 328, 58));
  const input = screen.getByRole("textbox");
  fireEvent.focus(input);
  expect(search.style.getPropertyValue("--search-space")).toBe("371px");

  viewport.height = 410;
  viewport.offsetTop = 60;
  viewport.dispatchEvent(new Event("resize"));
  expect(search.style.getPropertyValue("--search-space")).toBe("201px");
  bounds.mockReturnValue(new DOMRect(16, 111, 328, 58));
  fireEvent.scroll(window);
  expect(search.style.getPropertyValue("--search-space")).toBe("301px");

  fireEvent.keyDown(input, { key: "Escape" });
  bounds.mockClear();
  viewport.dispatchEvent(new Event("resize"));
  fireEvent.scroll(window);
  expect(bounds).not.toHaveBeenCalled();
});

for (const locale of ["ko", "en"] as const) {
  it.each([
    "gate", "eastGate", "solomon", "shuttle", "fountain", "lake", "facultyTennisEdge", "basketball",
    "futsal", "courtyard", "scienceOneCourtyard", "complexSunken", "danielParking",
    "studentTennisEdge", "lakePavilion", "libraryParking", "musicParking", "sportsParking",
    "scienceThreeParking", "samuelGrove", "samuelSayPath", "libraryDiagonal", "designPath", "labPath", "danielPlaza",
  ] as const)(`opens %s in the current language from either language (${locale})`, place => {
    const walk = getDictionary(locale).pages.map.walk;
    const path = (locale === "en" ? "/en" : "") + "/campus/map/walk";
    render(<LocaleProvider locale={locale}><FacilitySearch /></LocaleProvider>);
    const input = screen.getByRole("textbox");
    for (const lang of ["ko", "en"] as const) {
      fireEvent.change(input, { target: { value: getDictionary(lang).pages.map.walk[place] } });
      const result = screen.getByRole("link", { name: walk[place] + " " + walk.entry });
      expect(result).toHaveAttribute("href", path + (place === "gate" ? "" : "?from=" + place));
    }
  });
}

it.each(["ko", "en"] as const)("shows outdoor links for parking searches and clears them for CU (%s)", locale => {
  render(<LocaleProvider locale={locale}><FacilitySearch /></LocaleProvider>);
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "주차장" } });
  expect(screen.getAllByRole("link")).toHaveLength(5);
  expect(screen.getAllByRole("button").filter(b => b.querySelector("h4"))).toHaveLength(3);
  fireEvent.change(input, { target: { value: "CU" } });
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it.each(["ko", "en"] as const)("distinguishes the west door and the dated directory from a building search (%s)", locale => {
  const text = getDictionary(locale).pages.map;
  const path = (locale === "en" ? "/en" : "") + "/campus/map/walk?from=";
  render(<LocaleProvider locale={locale}><FacilitySearch /></LocaleProvider>);
  const input = screen.getByRole("textbox");
  for (const [term, place] of [
    ["제2과학관 서쪽 출입구", "scienceTwoWest"], ["Science Hall 2 West Entrance", "scienceTwoWest"],
    ["아트앤디자인관 정문", "artDesign"], ["Art and Design Hall Southwest Entrance", "artDesignWest"],
    ["식영실습관 앞길", "foodLab"], ["Student Center CU Entrance", "studentStore"],
  ] as const) {
    fireEvent.change(input, { target: { value: term } });
    expect(screen.getByRole("link", { name: text.walk[place] + " " + text.walk.entry })).toHaveAttribute("href", path + place);
  }
  fireEvent.change(input, { target: { value: "5005" } });
  expect(screen.getByText(text.tenantDirectoryAsOf.replace("{date}", "2025-07-16"))).toBeVisible();
});

it.each([
  ["ko", "제1실습관 309호"],
  ["en", "Practice Center 1 Room 309"],
  ["ko", "제1실습관 309호실 3층"],
  ["en", "Room 309 Practice Center 1 3F"],
] as const)("selects the correct floor and facility in %s for %s", (locale, query) => {
  const onSelect = vi.fn();
  render(<LocaleProvider locale={locale}><FacilitySearch onSelect={onSelect} /></LocaleProvider>);
  const location = buildings.find(b => b.id === "practice-center-1")!;
  const floorIndex = location.floors.findIndex(f => f.floor === 3);
  const facilityIndex = location.floors[floorIndex].facilities.findIndex(f => f.name === "전산교육실 (308~310호)");
  fireEvent.change(screen.getByRole("textbox"), { target: { value: query } });
  fireEvent.click(screen.getByRole("button", { name: /전산교육실|Computer Training Labs/ }));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith({
    buildingId: location.id, facility: { floorIndex, facilityIndex },
  });
});

it("clears results without selecting a building and still selects a subsequent result", () => {
  const onSelect = vi.fn();
  const text = getDictionary("ko").pages.map;
  render(<FacilitySearch onSelect={onSelect} />);
  const input = screen.getByRole("textbox", { name: text.searchPlaceholder });
  fireEvent.change(input, { target: { value: buildings[0].name } });
  const clear = screen.getByRole("button", { name: text.clearSearch });
  clear.focus();
  expect(clear).toHaveFocus();
  fireEvent.click(clear);
  expect(input).toHaveFocus();
  expect(input).toHaveValue("");
  expect(onSelect).not.toHaveBeenCalled();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();

  fireEvent.change(input, { target: { value: buildings[0].name } });
  const result = screen.getByRole("button", { name: new RegExp(buildings[0].name) });
  fireEvent.click(result);
  expect(onSelect).toHaveBeenCalledExactlyOnceWith({ buildingId: buildings[0].id });
  expect(input).toHaveValue("");
});

it("shows translated result labels with the same building, floor, and facility identity", () => {
  translated.active = true;const onSelect = vi.fn();
  const facility = { id: "lab", name: "신규 실험실", category: "연구" as const };
  const floor = { floor: 1, facilities: [facility] };
  const building = { ...buildings[0], id: "new", name: "신규 건물", nameEn: undefined, floors: [floor] };
  vi.spyOn(data, "searchFacilities").mockReturnValue([{ building, floor, facility }]);
  render(<LocaleProvider locale="en"><FacilitySearch onSelect={onSelect} /></LocaleProvider>);
  const input = screen.getByRole("textbox", { name: getDictionary("en").pages.map.searchPlaceholder });
  fireEvent.change(input, { target: { value: facility.name } });
  expect(input).toHaveValue(facility.name);
  expect(screen.getByText("Research")).toBeVisible();
  const result = screen.getByRole("button", { name: /English floors\.0\.facilities\.0\.name/ });
  expect(result).toHaveTextContent("English name");
  expect(translated.requests).toHaveBeenCalledWith({ kind: "map", id: building.id }, expect.objectContaining({ "floors.0.facilities.0.name": facility.name, name: building.name }));
  fireEvent.click(result);
  expect(onSelect).toHaveBeenCalledExactlyOnceWith({ buildingId: building.id, facility: { floorIndex: 0, facilityIndex: 0 } });
  expect(input).toHaveValue("");
});

it.each([
  ["paul", "바울관", "Paul Hall", "Campus Bookstore"],
  ["practice-center-1", "제1실습관/창업보육센터", "Practice Center 1 / Business Incubation Center", "Automotive Structure and Engine Lab"],
  ["science-1", "제1과학관", "Science Hall 1", "Food and Nutrition Teaching Kitchen"],
  ["science-2", "제2과학관", "Science Hall 2", "Animal Resources Program Office (Room 104)"],
  ["science-3", "제3과학관", "Science Hall 3", "Post Office"],
])("keeps %s and reviewed facilities in English while preserving Korean search", (id, name, english, label) => {
  translated.active = true;
  const view = render(<LocaleProvider locale="en"><FacilitySearch /></LocaleProvider>);
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: name } });
  expect(screen.getByRole("heading", { name: english })).toHaveAttribute("lang", "en");
  expect(translated.requests).toHaveBeenCalledWith({ kind: "map", id }, {});

  const facility = buildings.find(b => b.id === id)!.floors[0].facilities[0];
  translated.requests.mockClear();
  fireEvent.change(input, { target: { value: facility.name } });
  expect(screen.getByText(english)).toHaveAttribute("lang", "en");
  expect(translated.requests).toHaveBeenCalledWith({ kind: "map", id }, {});
  expect(screen.getByRole("heading", { name: label })).toHaveAttribute("lang", "en");

  translated.active = false;
  view.rerender(<LocaleProvider locale="ko"><FacilitySearch /></LocaleProvider>);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: name } });
  expect(screen.getByRole("heading", { name })).toHaveAttribute("lang", "ko");
});

it("selects the original facility by its English name without machine translation", () => {
  const onSelect = vi.fn();
  render(<LocaleProvider locale="en"><FacilitySearch onSelect={onSelect} /></LocaleProvider>);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "animal biotechnology program office" } });
  fireEvent.click(screen.getByRole("button", { name: /Room 209.*Science Hall 2/ }));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith({
    buildingId: "science-2", facility: { floorIndex: 1, facilityIndex: 6 },
  });
});

it("closes results from the keyboard and keeps the query and input focus", () => {
  const text = getDictionary("ko").pages.map;
  render(<FacilitySearch />);
  const input = screen.getByRole("textbox", { name: text.searchPlaceholder });
  fireEvent.change(input, { target: { value: "보건" } });
  const result = screen.getByRole("button", { name: /보건소.*2층/ });
  result.focus();
  fireEvent.keyDown(result, { key: "Escape" });
  expect(input).toHaveFocus();
  expect(input).toHaveValue("보건");
  expect(result).not.toBeInTheDocument();
});
