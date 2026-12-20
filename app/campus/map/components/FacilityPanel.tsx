"use client";

import Link from "next/link";
import { getBuildingById, categoryColors, childcareAreas, type FacilityLocation, type Floor } from "../lib/mapData";
import { Card } from "@/app/components/Card";
import { useContentTranslation } from "@/app/components/ContentTranslation";
import { Badge } from "@/app/components/Badge";
import { useId, useState } from "react";
import { Icon } from "@/app/components/Icon";
import {
  useDictionary,
  useLocale,
} from "@/app/components/LocaleContext";
import { localizePath } from "@/lib/i18n/routing";
import { koDictionary } from "@/lib/i18n/ko";
import {
  formatMapBuildingSummary,
  formatMapFloor,
  getEnglishBuildingName,
  getFacilityCategoryLabel,
} from "../lib/mapI18n";

interface FacilityPanelProps {
  buildingId?: string;
  selectedFacility?: FacilityLocation;
}

function hasFloorDescription(description?: string): description is string {
  return !!description && description !== koDictionary.pages.map.noFacilityInfo;
}

export function FacilityPanel({ buildingId, selectedFacility }: FacilityPanelProps) {
  const dictionary = useDictionary();
  const locale = useLocale();
  const text = dictionary.pages.map;
  const id = useId();
  const building = buildingId ? getBuildingById(buildingId) : null;
  const fixedName = building && getEnglishBuildingName(building.id, locale);
  const translation = useContentTranslation({ kind: "map", id: building?.id ?? "" }, building ? {
    ...(fixedName ? {} : { name: building.name }),
    ...Object.fromEntries(building.floors.flatMap((floor, floorIndex) => [
      ...(floor.facilities.length === 0 && hasFloorDescription(floor.description) ? [[`floors.${floorIndex}.description`, floor.description]] : []),
      ...floor.facilities.flatMap((facility, facilityIndex) => [
        ...(facility.nameEn ? [] : [[`floors.${floorIndex}.facilities.${facilityIndex}.name`, facility.name]]),
        ...(facility.description ? [[`floors.${floorIndex}.facilities.${facilityIndex}.description`, facility.description]] : []),
      ]),
    ])),
  } : {});
  const [expandedFloors, setExpandedFloors] = useState<Set<Floor["floor"]>>(
    new Set(building?.floors.map((floor) => floor.floor) ?? []),
  );

  if (!building) {
    return (
      <Card className="p-6 text-center text-neutral-500">
        <div className="flex justify-center mb-2">
          <Icon
            name="map-pin"
            size={32}
            color="rgb(209, 213, 219)"
            title={text.locationPin}
          />
        </div>
        <p className="text-sm">{text.selectBuilding}</p>
      </Card>
    );
  }

  const toggleFloor = (floor: Floor["floor"]) => {
    const newSet = new Set(expandedFloors);
    if (newSet.has(floor)) {
      newSet.delete(floor);
    } else {
      newSet.add(floor);
    }
    setExpandedFloors(newSet);
  };

  return (
    <div className="space-y-3">
      <Card className="border border-neutral-200 bg-white" hover={false}>
        <div className="flex items-start gap-3">
          <Icon
            name="map-pin"
            size={20}
            color="rgb(82, 82, 82)"
            className="flex-shrink-0 mt-0.5"
          />
          <div>
            <h2
              lang={fixedName ? "en" : translation.lang}
              tabIndex={-1}
              data-map-search-target={!selectedFacility ? "" : undefined}
              className="font-bold text-neutral-900 text-lg scroll-mt-24 scroll-mb-[calc(var(--bottom-nav-height)+12px)] focus-visible:outline-2 focus-visible:outline-primary-600"
            >
              {fixedName ?? translation.text("name", building.name)}
            </h2>
            <p lang={locale} className="text-sm text-neutral-600 mt-1">
              {formatMapBuildingSummary(building, locale, text)}
            </p>
          </div>
        </div>
        {building.guide === "childcare" && (
          <div lang={locale} className="mt-4 border-t border-neutral-200 pt-3 text-sm">
            <p className="leading-relaxed text-neutral-600">{text.childcare.scope}</p>
            <dl className="mt-3 space-y-2">
              {childcareAreas.map(([key, area]) => (
                <div key={key} className="flex items-baseline justify-between gap-3">
                  <dt className="text-neutral-800">{text.childcare[key]}</dt>
                  <dd className="whitespace-nowrap font-medium tabular-nums text-neutral-900">
                    {area} m²
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {building.id === "grand-auditorium" && (
          <Link
            href={localizePath("/campus/chapel-seats", locale)}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
          >
            <Icon name="map-pin" size={18} />
            {dictionary.campus.menus.chapelSeatsTitle}
          </Link>
        )}
      </Card>

      <div className="space-y-2">
        {building.floors.map((floor, floorIndex) => {
          const isExpanded = expandedFloors.has(floor.floor);
          const panelId = `${id}-floor-${floorIndex}`;
          const floorLabelId = `${panelId}-label`;

          return (
            <Card key={floor.floor} className="p-0 overflow-hidden">
              <button
                type="button"
                onClick={() => toggleFloor(floor.floor)}
                className="flex w-full items-center justify-between p-4 transition-colors hover:bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-inset"
                aria-expanded={isExpanded}
                aria-controls={panelId}
              >
                <h3 id={floorLabelId} className="font-semibold text-neutral-900">
                  {formatMapFloor(floor.floor, locale, text)}
                </h3>
                <Icon
                  name="chevron-down"
                  size={18}
                  color="rgb(156, 163, 175)"
                  className={`transition-transform ${
                    isExpanded ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isExpanded && (
                <div
                  id={panelId}
                  className="map-floor-content border-t border-neutral-200 bg-neutral-50 p-4 space-y-3"
                >
                  {floor.directoryAsOf && (
                    <p id={`${panelId}-as-of`} className="text-xs leading-5 text-neutral-700">
                      {text.tenantDirectoryAsOf.replace("{date}", floor.directoryAsOf)}
                    </p>
                  )}
                  {floor.facilities.length === 0 ? (
                    <p lang={hasFloorDescription(floor.description) ? translation.lang : locale} className="text-neutral-600 text-sm italic">
                      {hasFloorDescription(floor.description)
                        ? translation.text(`floors.${floorIndex}.description`, floor.description)
                        : text.noFacilityInfo}
                    </p>
                  ) : (
                    floor.facilities.map((facility, facilityIndex) => {
                      const fixedFacilityName = locale === "en" ? facility.nameEn : undefined;
                      const isTarget = selectedFacility?.floorIndex === floorIndex
                        && selectedFacility.facilityIndex === facilityIndex;
                      const labelId = `${panelId}-facility-${facilityIndex}`;
                      const descriptions = [floorLabelId, floor.directoryAsOf && `${panelId}-as-of`,
                        facility.locationNote && `${labelId}-note`].filter(Boolean);
                      return <div
                        key={`${building.id}-${floor.floor}-${facility.id}-${facilityIndex}`}
                        tabIndex={isTarget ? -1 : undefined}
                        data-map-search-target={isTarget ? "" : undefined}
                        role={isTarget ? "group" : undefined}
                        aria-labelledby={isTarget ? labelId : undefined}
                        aria-describedby={isTarget ? descriptions.join(" ") : undefined}
                        className={`flex items-start gap-3 scroll-mt-24 scroll-mb-[calc(var(--bottom-nav-height)+12px)] focus-visible:outline-2 focus-visible:outline-primary-600 ${
                          isTarget ? "-mx-2 rounded-md border-l-4 border-primary-600 bg-primary-50 py-1 pr-2 pl-1" : ""
                        }`}
                      >
                        <div
                          className="w-3 h-3 rounded-full flex-shrink-0 mt-1.5"
                          style={{
                            backgroundColor:
                              categoryColors[facility.category] || "#95A5A6",
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start gap-2">
                            <p id={labelId} lang={fixedFacilityName ? "en" : translation.lang} className="min-w-0 wrap-anywhere font-semibold text-neutral-900 text-sm leading-6">
                              {fixedFacilityName ?? translation.text(`floors.${floorIndex}.facilities.${facilityIndex}.name`, facility.name)}
                            </p>
                            <Badge
                              color={
                                facility.category === "식당"
                                  ? "red"
                                  : facility.category === "카페"
                                    ? "yellow"
                                    : facility.category === "의료"
                                      ? "green"
                                      : facility.category === "도서관"
                                        ? "yellow"
                                        : facility.category === "체육"
                                          ? "green"
                                          : facility.category === "편의"
                                            ? "blue"
                                            : "gray"
                              }
                              size="sm"
                              className="shrink-0 whitespace-nowrap"
                            >
                              {getFacilityCategoryLabel(facility.category, text)}
                            </Badge>
                          </div>
                          {facility.locationNote && (
                            <p id={`${labelId}-note`} className="mt-1 text-xs leading-5 text-neutral-700">
                              {text.locationNotes[facility.locationNote]}
                            </p>
                          )}
                          {facility.description && (
                            <p lang={translation.lang} className="text-xs text-neutral-600 mt-1">
                              {translation.text(`floors.${floorIndex}.facilities.${facilityIndex}.description`, facility.description)}
                            </p>
                          )}
                        </div>
                      </div>;
                    })
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
