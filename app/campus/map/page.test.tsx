import { LocaleProvider } from "@/app/components/LocaleProvider";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockKakaoMaps } from "@/tests/kakao-maps-mock";
import { getDictionary } from "@/lib/i18n";
import { buildings } from "./lib/mapData";
import MapPage from "./page";

vi.mock("@/lib/kakao-maps-loader", () => ({ loadKakaoMapsSdk: () => Promise.resolve(true) }));
const originalScrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollIntoView");
const scrollIntoView = vi.fn();
beforeEach(() => {
  scrollIntoView.mockClear();
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: scrollIntoView });
});
afterEach(() => {
  delete window.kakao;
  vi.unstubAllGlobals();
  if (originalScrollIntoView) Object.defineProperty(HTMLElement.prototype, "scrollIntoView", originalScrollIntoView);
  else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});

function search(query: string) {
  const input = screen.getByRole("textbox", { name: getDictionary("ko").pages.map.searchPlaceholder });
  fireEvent.change(input, { target: { value: query } });
  return input;
}

const walkStarts = [
  ["baekjuyeon", "hall"], ["practice-center-1", "practice"], ["central-library", "library"],
  ["zion", "zion"], ["paul", "paulNorth"], ["grand-auditorium", "auditorium"],
  ["music", "music"], ["multipurpose", "multiHall"], ["university-church", "church"], ["manna-house", "dining"],
  ["eden", "eden"], ["salem", "salem"], ["beniuel", "peniel"],
  ["theology", "theology"], ["smith", "smith"], ["samuel", "samuel"], ["student-association", "student"],
  ["counseling-center", "counseling"], ["sports-center", "sports"], ["international-education", "international"],
  ["say-annex", "say"], ["newstart-center", "newStart"], ["childcare-arum", "childcareArum"],
  ["childcare-daeum", "childcareDaeum"], ["food-nutrition-room", "foodLab"], ["lifelong-education", "lifelong"],
  ["daniel", "danielMain"], ["esra", "esra"], ["science-1", "scienceOne"], ["science-2", "scienceTwo"],
  ["science-3", "scienceThree"], ["design", "designEast"], ["museum", "museum"], ["john", "john"],
  ["foreign-professor-residence", "facultyHousing"], ["rodem", "rodem"], ["experimental-animal", "animalLab"],
  ["woodworking", "woodshop"], ["greenhouse", "greenhouse"], ["art-design", "artDesign"],
];
it("checks a walk starting point for every building", () => {
  expect(walkStarts.map(([id]) => id).sort()).toEqual(buildings.map(building => building.id).sort());
});

const groupSize = 8;
const walkGroupTimeout = process.platform === "win32" && !process.env.CI ? 15_000 : undefined;
const walkCases = (["ko", "en"] as const).flatMap(locale =>
  Array.from({ length: Math.ceil(walkStarts.length / groupSize) }, (_, index) => ({
    locale, group: index + 1, starts: walkStarts.slice(index * groupSize, (index + 1) * groupSize),
  })),
);

it.each(walkCases)("links to the campus walk in the current language ($locale, group $group)", async ({ locale, starts }) => {
  const sdk = mockKakaoMaps();
  render(<LocaleProvider locale={locale}><MapPage /></LocaleProvider>);
  const walkLink = screen.getByRole("link", { name: getDictionary(locale).pages.map.walk.entry });
  expect(walkLink)
    .toHaveAttribute("href", locale === "en" ? "/en/campus/map/walk" : "/campus/map/walk");
  await waitFor(() => expect(sdk.markers).toHaveLength(buildings.length));
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  for (const [id, query] of starts) {
    const marker = sdk.markers[buildings.findIndex(b => b.id === id)];
    const click = sdk.event.addListener.mock.calls.find(([target, event]) => target === marker && event === "click")!;
    act(() => (click[2] as () => void)());
    expect(walkLink)
      .toHaveAttribute("href", (locale === "en" ? "/en" : "") + "/campus/map/walk?from=" + query);
  }
}, walkGroupTimeout);

async function renderFacilitySearch(locale: "ko" | "en") {
  const sdk = mockKakaoMaps();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const { container } = render(<LocaleProvider locale={locale}><MapPage /></LocaleProvider>);
  await waitFor(() => expect(sdk.markers).toHaveLength(buildings.length));
  const text = getDictionary(locale).pages.map;
  const link = screen.getByRole("link", { name: text.walk.entry });
  const input = screen.getByRole("textbox");
  const path = (locale === "en" ? "/en" : "") + "/campus/map/walk?from=";
  function selectFacility(ko: string, en: string, start: string, index = 0) {
    fireEvent.change(input, { target: { value: locale === "en" ? en : ko } });
    fireEvent.click(container.querySelectorAll("button h4")[index]);
    expect(link).toHaveAttribute("href", path + start);
  }
  return { selectFacility, sdk, link, text, input, path };
}

it.each(["ko", "en"] as const)("links searched facilities to their specific entrances (%s)", async locale => {
  const { selectFacility } = await renderFacilitySearch(locale);
  selectFacility("부속유치원", "Kindergarten", "kindergarten");
  selectFacility("운화옥산 세미나실", "Unhwa Oksan", "scienceTwoAnnex");
  selectFacility("스튜디오", "Studio", "scienceTwoAnnex");
  selectFacility("이명준홀", "Lee Myeong-jun Hall", "theologyBasement");
});

it.each(["ko", "en"] as const)("links both Daniel Hall parking results to the same entrance (%s)", async locale => {
  const { selectFacility } = await renderFacilitySearch(locale);
  selectFacility("주차장", "Parking Garage", "scienceThreeParking");
  selectFacility("다니엘관 주차장", "Daniel Hall Parking Garage", "danielParking");
  selectFacility("다니엘관 주차장", "Daniel Hall Parking Garage", "danielParking", 1);
});

it.each(["ko", "en"] as const)("replaces the searched facility entrance on marker and gate selection (%s)", async locale => {
  const { selectFacility, sdk, link, text, input, path } = await renderFacilitySearch(locale);
  selectFacility("SU 라운지", "su lounge", "studentLounge");
  selectFacility("CU", "cu", "studentStore");
  const marker = sdk.markers[buildings.findIndex(b => b.id === "student-association")];
  const click = sdk.event.addListener.mock.calls.find(([target, event]) => target === marker && event === "click")!;
  act(() => (click[2] as () => void)());
  expect(link).toHaveAttribute("href", path + "student");
  expect(link).toHaveAccessibleName(text.walk.student + " · " + text.walk.entry);

  fireEvent.change(input, { target: { value: locale === "en" ? "East Gate" : "동문" } });
  expect(screen.getByRole("link", { name: text.walk.eastGate + " " + text.walk.entry }))
    .toHaveAttribute("href", path + "eastGate");
  if (locale === "ko") expect(screen.getByText("동문회 사무실")).toBeInTheDocument();
});

describe("Campus map marker lifecycle", () => {
  it("keeps all markers on building selection and repeated clicks, and releases their windows and listeners", async () => {
    const sdk = mockKakaoMaps();
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const { unmount } = render(<MapPage />);
    await waitFor(() => expect(sdk.markers).toHaveLength(buildings.length));
    act(() => sdk.flushFrames());
    sdk.windows.forEach((infoWindow) => infoWindow.close.mockClear());
    const input = search(buildings[0].name);
    fireEvent.click(screen.getByRole("button", { name: new RegExp(buildings[0].name) }));
    expect(sdk.markers).toHaveLength(buildings.length);
    expect(sdk.windows[0].open).toHaveBeenLastCalledWith(sdk.map, sdk.markers[0]);
    expect(sdk.windows[0].close).not.toHaveBeenCalled();
    const firstMarkerClick = sdk.event.addListener.mock.calls.find(([target]) => target === sdk.markers[0])![2] as () => void;
    input.focus();
    act(() => firstMarkerClick());
    act(() => sdk.flushFrames());
    expect(input).toHaveFocus();
    expect(sdk.markers).toHaveLength(buildings.length);
    expect(sdk.windows[0].close).not.toHaveBeenCalled();
    unmount();
    sdk.markers.forEach((marker) => expect(marker.setMap).toHaveBeenLastCalledWith(null));
    sdk.windows.forEach((infoWindow) => expect(infoWindow.close).toHaveBeenCalled());
    expect(sdk.event.removeListener.mock.calls).toHaveLength(sdk.event.addListener.mock.calls.length);
    for (const args of sdk.event.addListener.mock.calls) {
      expect(sdk.event.removeListener).toHaveBeenCalledWith(...args);
    }
    expect(sdk.pendingFrames()).toBe(0);
  });

  it.each([false, true])("focuses the exact facility in the visible panel when mobile=%s and the map SDK is unavailable", async (mobile) => {
    vi.stubGlobal("matchMedia", () => ({ matches: mobile }));
    const { container } = render(<MapPage />);
    await screen.findByRole("button", { name: getDictionary("ko").pages.map.retry });
    const selectClinic = () => {
      search("보건");
      fireEvent.click(screen.getByRole("button", { name: /보건소.*2층/ }));
    };
    selectClinic();
    const clinics = screen.getAllByRole("group", { name: "보건소" });
    const visibleClinic = clinics[mobile ? 1 : 0];
    await waitFor(() => expect(visibleClinic).toHaveFocus());
    expect(visibleClinic).toHaveAccessibleDescription("2층");
    const floor = visibleClinic.closest(".map-floor-content")!;
    const floorHeading = document.getElementById(visibleClinic.getAttribute("aria-describedby")!)!;
    const facilityName = document.getElementById(visibleClinic.getAttribute("aria-labelledby")!)!;
    expect(floorHeading.closest("button")).toHaveAttribute("aria-controls", floor.id);
    expect(floorHeading).not.toHaveClass("map-floor-content");
    expect(facilityName).not.toHaveClass("map-floor-content");
    const mobilePanel = container.querySelector("#facility-info") as HTMLElement;
    expect(within(mobilePanel).getByRole("group", { name: "보건소" })).toBe(clinics[1]);
    expect(new Set([...container.querySelectorAll("[id]")].map(item => item.id)).size).toBe(container.querySelectorAll("[id]").length);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest", behavior: "instant" });

    selectClinic();
    const selectedAgain = screen.getAllByRole("group", { name: "보건소" })[mobile ? 1 : 0];
    await waitFor(() => expect(selectedAgain).toHaveFocus());
  });
});
