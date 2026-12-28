import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import * as data from "../lib/mapData";
import { FacilityPanel } from "./FacilityPanel";
import { getDictionary } from "@/lib/i18n";
import LandmarkDirectory from "../walk/LandmarkDirectory";
import { directories } from "../walk/stops";

const requests = vi.hoisted(() => vi.fn());
vi.mock("@/app/components/ContentTranslation", () => ({
  useContentTranslation: (source: unknown, fields: unknown) => {
    requests(source, fields);
    return { text: (_key: string, fallback: string) => fallback, lang: "ko" };
  },
}));

it.each(["ko", "en"] as const)("keeps focus on the auditorium floor trigger and links to the local seat finder (%s)", locale => {
  render(<LocaleProvider locale={locale}><FacilityPanel buildingId="grand-auditorium" /></LocaleProvider>);
  const chapel = screen.getByRole("link", { name: getDictionary(locale).campus.menus.chapelSeatsTitle });
  expect(chapel).toHaveClass("ui-button-ghost");
  expect(chapel).toHaveAttribute("href", (locale === "en" ? "/en" : "") + "/campus/chapel-seats");
  const floor = screen.getAllByRole("button", { expanded: true })[0];
  floor.focus();
  for (const expanded of [false, true]) {
    fireEvent.click(floor);
    expect(floor).toHaveFocus();
    expect(floor).toHaveAttribute("aria-expanded", String(expanded));
    expect(Boolean(document.getElementById(floor.getAttribute("aria-controls")!))).toBe(expanded);
  }
});

it.each(["ko", "en"] as const)("distinguishes guides from floor directories and explains conflicting floor labels (%s)", locale => {
  const { walk, locationNotes } = getDictionary(locale).pages.map;
  for (const place of ["facultyHousing", "childcareArum", "childcareDaeum", "hall"] as const) {
    const view = render(<LocaleProvider locale={locale}>
      <LandmarkDirectory place={place} buildingId={directories[place]!} />
    </LocaleProvider>);
    expect(screen.getByRole("button")).toHaveTextContent(place === "hall" ? walk.facilities : walk.buildingGuide);
    view.unmount();
  }
  render(<LocaleProvider locale={locale}>
    <FacilityPanel buildingId="science-3" />
    <FacilityPanel buildingId="salem" />
  </LocaleProvider>);
  expect(screen.getByText(locationNotes.postOffice)).toBeInTheDocument();
  expect(screen.getByText(locationNotes.salemGuests)).toBeInTheDocument();
});

it.each(["ko", "en"] as const)("explains the office and gallery source differences in %s", locale => {
  const notes = getDictionary(locale).pages.map.locationNotes;
  for (const [buildingId, key] of [
    ["smith", "smithFacilities"], ["practice-center-1", "computing"], ["esra", "publicHealth"],
    ["science-1", "chemistry"], ["science-2", "lifeScience"], ["museum", "museumGallery"],
  ] as const) {
    const view = render(<LocaleProvider locale={locale}><FacilityPanel buildingId={buildingId} /></LocaleProvider>);
    expect(screen.getByText(notes[key])).toBeVisible();
    view.unmount();
  }
});

it.each(["ko", "en"] as const)("labels the dated tenant list and associates it with the selected room (%s)", locale => {
  const building = data.getBuildingById("practice-center-1")!;
  const floorIndex = building.floors.findIndex(f => f.floor === 5);
  const text = getDictionary(locale).pages.map;
  const note = text.tenantDirectoryAsOf.replace("{date}", "2025-07-16");
  const view = render(<LocaleProvider locale={locale}>
    <FacilityPanel buildingId={building.id} selectedFacility={{ floorIndex, facilityIndex: 0 }} />
  </LocaleProvider>);
  expect(screen.getByText(note)).toBeVisible();
  expect(view.container.querySelector("[data-map-search-target]")).toHaveAccessibleDescription(
    (locale === "ko" ? "5층 " : "5F ") + note,
  );
});

it("lets the category move below a long facility name in narrow panels", () => {
  render(<LocaleProvider locale="en"><FacilityPanel buildingId="central-library" /></LocaleProvider>);
  const name = screen.getByText("Woori Bank Sahmyook University Branch Office");
  expect(name.parentElement).toHaveClass("flex-wrap");
  expect(name).toHaveClass("grow", "wrap-anywhere");
  expect(name.nextElementSibling).toHaveTextContent("Convenience");
});

it("groups floors in a single card and keeps each toggle independent", () => {
  const building = data.buildings.find(item => item.floors.length > 1)!;
  render(<LocaleProvider locale="ko"><FacilityPanel buildingId={building.id} /></LocaleProvider>);
  const floors = screen.getAllByRole("button", { expanded: true });
  expect(floors).toHaveLength(building.floors.length);
  const card = floors[0].closest(".rounded-card");
  expect(card).not.toBeNull();
  expect(floors.every(button => button.closest(".rounded-card") === card)).toBe(true);
  fireEvent.click(floors[0]);
  expect(floors[0]).toHaveAttribute("aria-expanded", "false");
  expect(floors[1]).toHaveAttribute("aria-expanded", "true");
  expect(document.getElementById(floors[1].getAttribute("aria-controls")!)).toBeVisible();
});

it.each(data.buildings)("renders $id in both languages without automatic translation", building => {
  const { id, floors } = building;
  const panel = (locale: "ko" | "en") => (
    <LocaleProvider locale={locale}><FacilityPanel buildingId={id} /></LocaleProvider>
  );
  const { container, rerender } = render(panel("en"));
  expect(requests).toHaveBeenLastCalledWith({ kind: "map", id }, {});
  const labels = (lang: string) => Array.from(container.querySelectorAll(".map-floor-content"), floor =>
    Array.from(floor.querySelectorAll(`p[lang="${lang}"]`), node => node.textContent));
  expect(container.querySelector('h2[lang="en"]')?.textContent).toBe(building.nameEn);
  expect(labels("en")).toEqual(floors.map(f => f.facilities.length
    ? f.facilities.map(item => item.nameEn) : ["No facility information available."]));
  if (building.guide) expect(screen.queryByText("No facility information available.")).toBeNull();
  rerender(panel("ko"));
  expect(container.querySelector('h2[lang="ko"]')?.textContent).toBe(building.name);
  expect(labels("ko")).toEqual(floors.map(f => f.facilities.length
    ? f.facilities.map(item => item.name) : [f.description]));
  if (building.guide) expect(screen.queryByText("정보가 없습니다")).toBeNull();
});

it.each(["ko", "en"] as const)("shows housing and center-wide facilities without assigning a building or floor in %s", locale => {
  const panel = (id: string) => (
    <LocaleProvider locale={locale}><FacilityPanel buildingId={id} /></LocaleProvider>
  );
  const { container, rerender } = render(panel("foreign-professor-residence"));
  const ko = locale === "ko";
  expect(screen.getByText(ko ? "외국인 교수용 주거시설" : "Housing for international faculty")).toBeVisible();
  expect(container.querySelector("dl, button")).toBeNull();

  for (const id of ["childcare-arum", "childcare-daeum"]) {
    rerender(panel(id));
    expect(screen.getByText(ko ? "어린이집 전체 시설 안내" : "Center-wide facilities")).toBeVisible();
    expect(screen.getByText(ko ? /전체 공시 기준/ : /entire Sahmyook University Childcare Center/)).toBeVisible();
    expect(Array.from(container.querySelectorAll("dt"), n => n.textContent)).toEqual(ko
      ? ["보육실 5개", "보건·위생 공간", "조리·급식 공간", "교사실", "양호실·사무실·기타 공간"]
      : ["5 childcare rooms", "Health and hygiene facilities", "Kitchen and dining areas", "Teachers’ room", "Infirmary, office and other spaces"]);
    expect(Array.from(container.querySelectorAll("dd"), n => n.textContent)).toEqual(
      ["267 m²", "30 m²", "18 m²", "11 m²", "20 m²"],
    );
    expect(container.querySelector("button")).toBeNull();
  }
});

it.each([
  ["ko", "지하", "층 미확인", "총 2개 층 · 3개 시설"],
  ["en", "Basement", "Floor unconfirmed", "Total 2 floors · 3 facilities"],
] as const)("does not invent a basement number or count an unknown floor in %s", (locale, basement, unassigned, summary) => {
  const panel = (id: string) => (
    <LocaleProvider locale={locale}><FacilityPanel key={id} buildingId={id} /></LocaleProvider>
  );
  const { rerender } = render(panel("say-annex"));
  expect(screen.getByRole("button", { name: basement })).toBeVisible();
  rerender(panel("rodem"));
  expect(screen.getByRole("button", { name: unassigned })).toBeVisible();
  expect(screen.getByText(summary)).toBeVisible();
});

it("keeps automatic translation for unreviewed names and visible floor descriptions only", () => {
  const lookup = vi.spyOn(data, "getBuildingById").mockReturnValue({
    ...data.buildings[0], id: "new", name: "새 건물", nameEn: undefined,
    floors: [
      { floor: 1, description: "중복 설명", facilities: [{ id: "new", name: "새 시설", category: "학습" }] },
      { floor: 2, description: "별도 설명", facilities: [] },
    ],
  });
  try {
    render(<LocaleProvider locale="en"><FacilityPanel buildingId="new" /></LocaleProvider>);
    expect(requests).toHaveBeenLastCalledWith({ kind: "map", id: "new" }, {
      name: "새 건물", "floors.0.facilities.0.name": "새 시설", "floors.1.description": "별도 설명",
    });
  } finally {
    lookup.mockRestore();
  }
});
