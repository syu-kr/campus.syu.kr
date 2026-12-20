import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getBuildingById } from "../lib/mapData";
import { FacilityPanel } from "./FacilityPanel";

const requests = vi.hoisted(() => vi.fn());
vi.mock("@/app/components/ContentTranslation", () => ({
  useContentTranslation: (source: unknown, fields: unknown) => {
    requests(source, fields);
    return { text: (_key: string, fallback: string) => fallback, lang: "ko" };
  },
}));

it.each([
  ["science-1", 4, 27],
  ["science-2", 5, 28],
  ["science-3", 5, 35],
] as const)("renders every %s facility in floor order without an English API request", (id, floors, count) => {
  const building = getBuildingById(id)!;
  const panel = (locale: "ko" | "en") => (
    <LocaleProvider locale={locale}><FacilityPanel buildingId={id} /></LocaleProvider>
  );
  const { container, rerender } = render(panel("en"));
  expect(requests).toHaveBeenLastCalledWith({ kind: "map", id }, {});
  const labels = () => Array.from(container.querySelectorAll(".map-floor-content"), floor =>
    Array.from(floor.querySelectorAll("p[lang]"), node => node.textContent));
  expect(labels()).toHaveLength(floors);
  expect(labels().flat()).toHaveLength(count);
  expect(labels()).toEqual(building.floors.map(f => f.facilities.map(item => item.nameEn)));
  expect(container.querySelectorAll('p[lang="en"]')).toHaveLength(count);
  for (const label of labels().flat()) {
    expect(label).toMatch(/[A-Za-z]/);
    expect(label).not.toMatch(/\p{Script=Hangul}/u);
  }
  rerender(panel("ko"));
  expect(labels()).toEqual(building.floors.map(f => f.facilities.map(item => item.name)));
});

it("keeps automatic translation for unreviewed names and visible floor descriptions only", () => {
  const panel = (id: string) => (
    <LocaleProvider locale="en"><FacilityPanel key={id} buildingId={id} /></LocaleProvider>
  );
  const { rerender } = render(panel("paul"));
  const fields = requests.mock.lastCall![1];
  expect(fields["floors.0.facilities.0.name"]).toBe("구내서점");
  expect(fields).not.toHaveProperty(["floors.0.description"]);
  rerender(panel("eden"));
  expect(requests).toHaveBeenLastCalledWith({ kind: "map", id: "eden" },
    expect.objectContaining({ "floors.0.description": "정보가 없습니다" }));
});
