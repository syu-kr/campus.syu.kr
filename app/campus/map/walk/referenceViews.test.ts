import { describe, expect, it } from "vitest";
import { destinations, referenceView, type Destination } from "./stops";

// Values read from the public panoramas. See docs/CAMPUS_WALK_REFERENCES.md.
const correctedViews: [Destination, number, number, number, number][] = [
  ["auditoriumWest", 1212021367, 76, -6, 0],
  ["churchEast", 1212020538, 289, -2, 0],
  ["danielParking", 1212020884, 257, -8, 0],
  ["scienceTwoWest", 1212021081, 67, -5, 0],
  ["scienceThree", 1212020868, 24, 4, 0],
  ["scienceThreeUpper", 1212020868, 55, -6, 0],
  ["designEast", 1212021276, 321, -7, 0],
  ["newStart", 1212020822, 61, -4, 1],
  ["counseling", 1198345671, 342, -7, 0],
  ["foodLab", 1198345671, 321, -8, 0],
  ["basketball", 1212020831, 261, -10, 0],
  ["studentStore", 1212020653, 326, 9, 0],
  ["studentLounge", 1212020673, 66, 3, 0],
  ["rodem", 1212021606, 308, -7, 0],
  ["animalLab", 1212021288, 335, -8, 0],
  ["greenhouse", 1212021272, 42, -9, 0],
  ["artDesignEast", 1212021268, 262, -7, 0],
  ["john", 1212020622, 302, -7, 0],
  ["musicParking", 1212020576, 69, -7, 0],
  ["libraryDiagonal", 1212020911, 244, 5, 1],
];

describe("walk destination references", () => {
  it("links every destination to a public panorama and only shares intentional school views", () => {
    const places = new Map<string, Destination[]>();
    for (const place of destinations) {
      const href = referenceView(place);
      const { origin, pathname, searchParams } = new URL(href);
      if (origin === "https://map.kakao.com") {
        expect(searchParams.get("panoid")).toMatch(/^\d{10}$/);
        expect(searchParams.get("pan")).toMatch(/^\d+$/);
        expect(Number(searchParams.get("pan"))).toBeLessThanOrEqual(360);
        expect(searchParams.get("zoom")).toMatch(/^[0-3]$/);
        expect(searchParams.get("map_attribute")).toBe("ROADVIEW");
      } else if (origin === "https://map.naver.com") {
        expect(pathname).toBe("/p");
        expect(searchParams.get("p")).toMatch(/^[\w-]+,\d+,-?\d+,\d+,Float$/);
      } else {
        expect(origin).toBe("https://www.syu.ac.kr");
        expect(pathname).toMatch(/^\/wp-content\/themes\/syu-main\/vrtour\/panorama\/[\dA-Z]+\/tour\.html$/);
      }
      places.set(href, [...(places.get(href) ?? []), place]);
    }
    expect([...places.values()].filter(group => group.length > 1)).toEqual([
      ["samuel", "samuelGrove"],
      ["danielMain", "complexSunken", "danielPlaza"],
      ["scienceOne", "scienceOneCourtyard"],
      ["lake", "lakePavilion"],
    ]);
  });

  it.each(correctedViews)("opens the reviewed camera, heading and field of view for %s", (id, pano, pan, tilt, zoom) => {
    const url = new URL(referenceView(id));
    expect(url.origin).toBe("https://map.kakao.com");
    expect(["panoid", "pan", "tilt", "zoom"].map(k => url.searchParams.get(k)))
      .toEqual([pano, pan, tilt, zoom].map(String));
  });
});
