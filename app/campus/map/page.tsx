"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { buttonStyles } from "@/app/components/Button";
import { Container } from "@/app/components/Container";
import { MapView } from "./components/MapView";
import { FacilityPanel } from "./components/FacilityPanel";
import { FacilitySearch } from "./components/FacilitySearch";
import { Icon } from "@/app/components/Icon";
import { useDictionary, useLocale } from "@/app/components/LocaleContext";
import { localizePath } from "@/lib/i18n/routing";
import { walkFromBuilding } from "./walk/stops";
import { getBuildingById, type FacilitySearchSelection } from "./lib/mapData";

export default function MapPage() {
  const locale = useLocale();
  const dictionary = useDictionary();
  const text = dictionary.pages.map;
  const [selectedBuilding, setSelectedBuilding] = useState<string>();
  const [highlightedBuilding, setHighlightedBuilding] = useState<string>();
  const [selectionVersion, setSelectionVersion] = useState(0);
  const [searchSelection, setSearchSelection] = useState<FacilitySearchSelection>();
  const desktopFacilityInfoRef = useRef<HTMLDivElement>(null);
  const mobileFacilityInfoRef = useRef<HTMLDivElement>(null);
  const location = searchSelection?.facility;
  const facility = location && getBuildingById(searchSelection.buildingId)
    ?.floors[location.floorIndex]?.facilities[location.facilityIndex];
  const walkStart = facility?.walkStart ?? walkFromBuilding(selectedBuilding);

  const handleBuildingSelect = useCallback((buildingId: string) => {
    setSearchSelection(undefined);
    setSelectedBuilding(buildingId);
    setHighlightedBuilding(buildingId);
    setSelectionVersion((version) => version + 1);
  }, []);

  const handleFacilitySelect = (selection: FacilitySearchSelection) => {
    handleBuildingSelect(selection.buildingId);
    setSearchSelection(selection);
  };

  useEffect(() => {
    if (!selectedBuilding) return;
    const mobile = window.matchMedia("(max-width: 1023px)").matches;

    const frame = requestAnimationFrame(() => {
      if (searchSelection) {
        const panel = mobile ? mobileFacilityInfoRef.current : desktopFacilityInfoRef.current;
        const target = panel?.querySelector<HTMLElement>("[data-map-search-target]");
        if (target) {
          target.scrollIntoView({ block: "nearest", behavior: "instant" });
          target.focus({ preventScroll: true });
        }
      } else if (mobile) {
        mobileFacilityInfoRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedBuilding, selectionVersion, searchSelection]);

  return (
    <Container className="py-6 sm:py-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Icon
              name="map"
              size={28}
              color="rgb(37, 99, 235)"
              title={text.title}
            />
            <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900">
              {text.title}
            </h1>
          </div>
          <p className="text-neutral-600">{text.description}</p>
        </div>
        <Link
          href={localizePath("/campus/map/walk", locale) + (walkStart ? "?from=" + walkStart : "")}
          prefetch={false}
          className={buttonStyles()}
        >
          {text.walk.entry}
          <Icon name="chevron-right" size={16} />
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="lg:col-span-2">
          <FacilitySearch onSelect={handleFacilitySelect} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-lg overflow-hidden shadow-lg border border-neutral-200 h-fit">
          <MapView
            selectedBuilding={selectedBuilding}
            selectionVersion={selectionVersion}
            highlightedBuilding={highlightedBuilding}
            onBuildingSelect={handleBuildingSelect}
          />
        </div>

        <div ref={desktopFacilityInfoRef} className="hidden lg:flex lg:flex-col space-y-4 max-h-[calc(100vh-6rem)] overflow-y-auto">
          <FacilityPanel
            key={`desktop-${selectedBuilding}-${selectionVersion}`}
            buildingId={selectedBuilding}
            selectedFacility={searchSelection?.facility}
          />
        </div>
      </div>

      <div
        ref={mobileFacilityInfoRef}
        id="facility-info"
        className="mt-6 scroll-mt-24 lg:hidden"
      >
        <div className="mt-4">
          <FacilityPanel
            key={`mobile-${selectedBuilding}-${selectionVersion}`}
            buildingId={selectedBuilding}
            selectedFacility={searchSelection?.facility}
          />
        </div>
      </div>
    </Container>
  );
}
