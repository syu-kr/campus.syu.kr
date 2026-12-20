"use client";

import { buildings, type Building } from "../lib/mapData";
import { getEnglishBuildingName } from "../lib/mapI18n";
import { groupBuildings, markerSize } from "../lib/markerGroups";
import { BuildingMarker } from "./BuildingMarker";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { loadKakaoMapsSdk } from "@/lib/kakao-maps-loader";
import { Button } from "@/app/components/Button";
import { Modal } from "@/app/components/Modal";
import { PublicContentTranslation } from "@/app/components/ContentTranslation";
import styles from "./MapView.module.css";
import {
  useDictionary,
  useLocale,
} from "@/app/components/LocaleProvider";

interface MapViewProps {
  selectedBuilding?: string;
  selectionVersion?: number;
  highlightedBuilding?: string;
  onBuildingSelect?: (buildingId: string) => void;
}

export function MapView({
  selectedBuilding,
  selectionVersion,
  highlightedBuilding,
  onBuildingSelect,
}: MapViewProps) {
  const dictionary = useDictionary();
  const locale = useLocale();
  const text = dictionary.pages.map;
  const mapContainer = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<KakaoMap | null>(null);
  const [groups, setGroups] = useState<Building[][]>([]);
  const [choices, setChoices] = useState<Building[]>([]);
  const [sdkReady, setSdkReady] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const retryStatusRef = useRef<HTMLParagraphElement>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const currentInfoWindowRef = useRef<KakaoInfoWindow | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const sdkLoaded = await loadKakaoMapsSdk();
      if (!cancelled && sdkLoaded) {
        setSdkReady(true);
      } else if (!cancelled) {
        setLoadState("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [retryAttempt]);

  useEffect(() => {
    if (!sdkReady || !mapContainer.current) {
      return;
    }

    try {
      const kakaoMaps = window.kakao?.maps as KakaoMapsNamespace | undefined;
      if (!kakaoMaps) {
        setLoadState("error");
        return;
      }

      const container = mapContainer.current;
      const options = {
        center: new kakaoMaps.LatLng(
          37.643016227336034,
          127.1055106035126,
        ),
        level: 4,
      };

      const newMap = new kakaoMaps.Map(container, options);
      setMap(newMap);
      setLoadState("ready");

      // A search may already have moved the map while the SDK was loading.
      const frame = requestAnimationFrame(() => newMap.relayout());
      return () => cancelAnimationFrame(frame);
    } catch {
      setLoadState("error");
    }
  }, [sdkReady]);

  useEffect(() => {
    if (!map || !selectedBuilding) return;

    const building = buildings.find((b) => b.id === selectedBuilding);
    const kakaoMaps = window.kakao?.maps as KakaoMapsNamespace | undefined;
    if (building && kakaoMaps) {
      const moveLatLng = new kakaoMaps.LatLng(
        Number(building.lat),
        Number(building.lng),
      );
      map.setCenter(moveLatLng);
      map.setLevel(3);
    }
  }, [selectedBuilding, selectionVersion, map]);

  useEffect(() => {
    const maps = window.kakao?.maps;
    if (!map || !maps) return;
    const regroup = () => {
      const projection = map.getProjection();
      setGroups(groupBuildings(buildings, building => projection.containerPointFromCoords(
        new maps.LatLng(Number(building.lat), Number(building.lng)),
      ), selectedBuilding ?? highlightedBuilding));
    };
    regroup();
    maps.event.addListener(map, "zoom_changed", regroup);
    return () => maps.event.removeListener(map, "zoom_changed", regroup);
  }, [map, selectedBuilding, highlightedBuilding]);

  const handleInfoWindowOpen = useCallback((infoWindow: KakaoInfoWindow) => {
    if (currentInfoWindowRef.current !== infoWindow) {
      currentInfoWindowRef.current?.close();
    }
    currentInfoWindowRef.current = infoWindow;
  }, []);

  return (
    <>
      <p ref={retryStatusRef} role="status" tabIndex={-1} className="sr-only">{loadState === "loading" ? text.loadingTitle : loadState === "error" ? text.unavailableTitle : text.selectBuilding}</p>
      {loadState === "error" ? (
        <MapUnavailableState onRetry={() => { retryStatusRef.current?.focus({ preventScroll: true });setSdkReady(false);setLoadState("loading");setRetryAttempt(value => value + 1); }} />
      ) : (
        <div className="relative h-[min(60vh,600px)] min-h-[360px] w-full">
          <div ref={mapContainer} className={`${styles.canvas} h-full w-full`} />
          {loadState === "loading" && (
            <div className="absolute inset-0 flex items-center justify-center bg-neutral-50">
              <div className="w-full max-w-[18rem] px-4 text-center sm:max-w-sm">
                <p className="font-semibold text-neutral-900">
                  {text.loadingTitle}
                </p>
                <p className="mt-2 break-keep text-sm leading-6 text-neutral-600">
                  {text.loadingMessage}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
      {map && groups.map(group => {
        const building = group[0];
        return (
          <Fragment key={building.id}>
            <BuildingMarker
              building={building}
              isHighlighted={
                highlightedBuilding === building.id ||
                selectedBuilding === building.id
              }
              map={map}
              onClick={onBuildingSelect}
              onInfoWindowOpen={handleInfoWindowOpen}
              locale={locale}
              labels={text}
            />
            {group.length > 1 && (
              <BuildingGroupButton map={map} group={group} onOpen={setChoices} />
            )}
          </Fragment>
        );
      })}
      <Modal
        isOpen={choices.length > 0}
        title={text.buildingGroup.replace("{count}", String(choices.length))}
        description={text.selectBuilding}
        onClose={() => setChoices([])}
        size="sm"
      >
        {choices.map(building => {
          const fixedName = getEnglishBuildingName(building.id, locale);
          return <PublicContentTranslation key={building.id} source={{ kind: "map", id: building.id }} content={fixedName ? {} : { name: building.name }}>
            {translation => (
              <button
                type="button"
                lang={fixedName ? "en" : translation.lang}
                className="min-h-12 w-full rounded-lg px-3 py-2 text-left font-medium text-neutral-900 hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-primary-500"
                onClick={() => {
                  setChoices([]);
                  onBuildingSelect?.(building.id);
                }}
              >
                {fixedName ?? translation.text("name", building.name)}
              </button>
            )}
          </PublicContentTranslation>;
        })}
      </Modal>
    </>
  );
}

function BuildingGroupButton({ map, group, onOpen }: {
  map: KakaoMap;
  group: Building[];
  onOpen: (buildings: Building[]) => void;
}) {
  const label = useDictionary().pages.map.buildingGroup.replace("{count}", String(group.length));
  const locale = useLocale();
  useEffect(() => {
    const maps = window.kakao?.maps;
    if (!maps) return;
    // Preserve the pin tip and its info window. The button covers the full pin.
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", label + " · " + group.map(b => getEnglishBuildingName(b.id, locale) ?? b.name).join(", "));
    button.title = label;
    button.className = "flex cursor-pointer justify-center rounded-full pt-1 focus-visible:outline-2 focus-visible:outline-neutral-900";
    button.style.width = markerSize.width + "px";
    button.style.height = markerSize.height + "px";
    const count = document.createElement("span");
    count.className = "grid size-8 place-items-center rounded-full border-2 border-white bg-primary-700 text-base font-bold text-white";
    count.textContent = String(group.length);
    button.append(count);
    button.onclick = () => onOpen(group);
    const anchor = group[0];
    const overlay = new maps.CustomOverlay({
      map,
      position: new maps.LatLng(Number(anchor.lat), Number(anchor.lng)),
      content: button,
      clickable: true,
      yAnchor: 1,
      zIndex: 2,
    });
    return () => {
      button.onclick = null;
      overlay.setMap(null);
    };
  }, [map, group, label, locale, onOpen]);
  return null;
}

function MapUnavailableState({ onRetry }: { onRetry: () => void }) {
  const dictionary = useDictionary();
  const text = dictionary.pages.map;

  return (
    <div className="flex w-full items-center justify-center bg-neutral-50 px-4 py-6 sm:py-8">
      <div className="w-full max-w-[18rem] text-center sm:max-w-sm">
        <p className="font-semibold text-neutral-900">
          {text.unavailableTitle}
        </p>
        <p className="mt-2 break-keep text-sm leading-6 text-neutral-600">
          {text.unavailableMessage}
        </p>
        <Button variant="secondary" className="mt-4" onClick={onRetry}>{text.retry}</Button>
        <details className="mt-4 text-left text-sm text-neutral-600">
          <summary className="m3-disclosure-trigger text-primary-600">{text.unavailableHelp}</summary>
          <p className="mt-2 leading-6">{text.unavailableBrowserHelp}</p>
        </details>
      </div>
    </div>
  );
}
