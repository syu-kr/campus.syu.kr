"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useState, useMemo, useRef } from "react";
import { localizePath } from "@/lib/i18n/routing";
import { searchWalkPlaces, searchFacilities, categoryColors, type FacilitySearchSelection } from "../lib/mapData";
import { Card } from "@/app/components/Card";
import { Icon } from "@/app/components/Icon";
import { PublicContentTranslation } from "@/app/components/ContentTranslation";
import {
  useDictionary,
  useLocale,
} from "@/app/components/LocaleProvider";
import {
  formatMapFloor,
  getEnglishBuildingName,
  getFacilityCategoryLabel,
  formatMapBuildingSummary,
} from "../lib/mapI18n";

interface FacilitySearchProps {
  onSelect?: (selection: FacilitySearchSelection) => void;
}

export function FacilitySearch({ onSelect }: FacilitySearchProps) {
  const dictionary = useDictionary();
  const locale = useLocale();
  const text = dictionary.pages.map;
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const search = searchRef.current;
    if (!isOpen || !search) return;

    const viewport = window.visualViewport;
    const measure = () => {
      const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      search.style.setProperty("--search-space", `${bottom - search.getBoundingClientRect().bottom}px`);
    };
    // Reserve room for at least one result when opening on a short landscape screen.
    search.scrollIntoView?.({ block: "nearest", behavior: "instant" });
    measure();
    window.addEventListener("scroll", measure);
    window.addEventListener("resize", measure);
    viewport?.addEventListener("resize", measure);
    viewport?.addEventListener("scroll", measure);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      viewport?.removeEventListener("resize", measure);
      viewport?.removeEventListener("scroll", measure);
    };
  }, [isOpen]);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return searchFacilities(query);
  }, [query]);
  const places = useMemo(() => searchWalkPlaces(query), [query]);
  const hasResults = places.exact.length + places.partial.length + results.length > 0;
  const walkLink = (place: typeof places.exact[number]) => (
    <Link
      key={place}
      href={localizePath("/campus/map/walk", locale) + (place === "gate" ? "" : "?from=" + place)}
      prefetch={false}
      className="block p-3 text-sm font-semibold text-neutral-900 hover:bg-neutral-50 focus:bg-neutral-50"
    >
      {text.walk[place]}{" "}
      <span className="mt-0.5 block text-xs font-normal text-neutral-600">{text.walk.entry}</span>
    </Link>
  );

  return (
    <div ref={searchRef} className="map-search relative z-30" onKeyDown={(event) => {
      if (event.key !== "Escape" || !isOpen) return;
      event.preventDefault();
      event.stopPropagation();
      inputRef.current?.focus();
      setIsOpen(false);
    }}>
      <div className={`relative ${isOpen && hasResults ? "z-50" : ""}`}>
        <div className="flex h-14 items-center gap-2 bg-white border border-neutral-300 rounded-lg px-3 py-1 focus-within:ring-2 focus-within:ring-primary-500 focus-within:border-transparent">
          <Icon
            name="search"
            size={18}
            className="shrink-0 text-neutral-500"
          />
          <label htmlFor={inputId} className="sr-only">
            {text.searchPlaceholder}
          </label>
          <input
            id={inputId}
            ref={inputRef}
            type="text"
            placeholder={text.searchPlaceholder}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            className="min-w-0 flex-1 outline-none text-sm text-neutral-900 placeholder-neutral-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                inputRef.current?.focus();
                setQuery("");
                setIsOpen(false);
              }}
              className="m3-icon-button shrink-0"
              aria-label={text.clearSearch}
            >
              <Icon
                name="x"
                size={16}
              />
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <Card className="map-search-results absolute inset-x-0 top-full z-50 mt-1.5 overflow-y-auto overscroll-contain shadow-lg">
          {!hasResults ? (
            <div className="p-4 text-center text-neutral-500 text-sm">
              {query ? text.noResults : text.enterQuery}
            </div>
          ) : (
            <div className="divide-y">
              {places.exact.map(walkLink)}
              {results.map((result) => {
                const fixedName = getEnglishBuildingName(result.building.id, locale);
                const fixedFacilityName = locale === "en" ? result.facility?.nameEn : undefined;
                const floorIndex = result.building.floors.findIndex(floor => floor === result.floor);
                const facilityIndex = result.floor?.facilities.findIndex(facility => facility === result.facility) ?? -1;
                const prefix = `floors.${floorIndex}.facilities.${facilityIndex}`;
                return <PublicContentTranslation key={`${result.building.id}-${floorIndex}-${facilityIndex}`} source={{ kind: "map", id: result.building.id }} content={{
                  ...(fixedName ? {} : { name: result.building.name }),
                  ...(result.facility?.name && !fixedFacilityName ? { [`${prefix}.name`]: result.facility.name } : {}),
                  ...(result.facility?.description ? { [`${prefix}.description`]: result.facility.description } : {}),
                }}>{translation => <button
                  type="button"
                  onClick={() => {
                    onSelect?.({
                      buildingId: result.building.id,
                      facility: result.facility ? { floorIndex, facilityIndex } : undefined,
                    });
                    setQuery("");
                    setIsOpen(false);
                  }}
                  className="w-full p-3 text-left transition-colors hover:bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-inset"
                >
                  <div className="flex items-start gap-3">
                    {result.facility && (
                      <div className="mt-1 flex flex-shrink-0 items-center gap-1">
                        <div
                          className="h-3 w-3 rounded-full"
                          style={{
                            backgroundColor:
                              categoryColors[result.facility.category!] ||
                              "#95A5A6",
                          }}
                        />
                        <span className="text-[10px] text-neutral-500">
                          {getFacilityCategoryLabel(
                            result.facility.category,
                            text,
                          )}
                        </span>
                      </div>
                    )}
                    {!result.facility && (
                      <div className="w-3 h-3 rounded-full flex-shrink-0 mt-1 bg-blue-600" />
                    )}
                    <div className="flex-1 min-w-0">
                      {result.facility ? (
                        <>
                          <h4 lang={fixedFacilityName ? "en" : translation.lang} className="font-semibold text-neutral-900 text-sm">
                            {fixedFacilityName ?? translation.text(`${prefix}.name`, result.facility.name ?? "")}
                          </h4>
                          <p className="text-xs text-neutral-600 mt-0.5">
                            <span lang={fixedName ? "en" : translation.lang}>{fixedName ?? translation.text("name", result.building.name)}</span>{" "}
                            {formatMapFloor(result.floor!.floor, locale, text)}
                          </p>
                          {result.floor?.directoryAsOf && (
                            <p className="mt-1 text-xs leading-5 text-neutral-600">
                              {text.tenantDirectoryAsOf.replace("{date}", result.floor.directoryAsOf)}
                            </p>
                          )}
                          {result.facility.description && (
                            <p lang={translation.lang} className="text-xs text-neutral-500 mt-1">
                              {translation.text(`${prefix}.description`, result.facility.description)}
                            </p>
                          )}
                        </>
                      ) : (
                        <>
                          <h4 lang={fixedName ? "en" : translation.lang} className="font-semibold text-neutral-900 text-sm">
                            {fixedName ?? translation.text("name", result.building.name)}
                          </h4>
                          <p className="text-xs text-neutral-600 mt-0.5">
                            {formatMapBuildingSummary(result.building, locale, text)}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </button>}</PublicContentTranslation>;
              })}
              {places.partial.map(walkLink)}
            </div>
          )}
        </Card>
      )}

      {isOpen && hasResults && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}
