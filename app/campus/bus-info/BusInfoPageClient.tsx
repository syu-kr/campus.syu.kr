"use client";

import type { MouseEvent, ReactNode } from "react";

import { Container } from "@/app/components/Container";
import { useDictionary } from "@/app/components/LocaleProvider";
import { trackCampusAnalytics } from "@/lib/campus-analytics";
import { replaceBusQuery, useBusQuery } from "./useBusQuery";
import PublicTransitSection from "./PublicTransitSection";
import ShuttleSection from "./ShuttleSection";
import type { ShuttleInitialData } from "./ShuttleSection";

export default function BusInfoPageClient({ initialData, shuttleContent }: {
  initialData?: ShuttleInitialData;
  shuttleContent?: ReactNode;
}) {
  const dictionary = useDictionary();
  const text = dictionary.pages.busInfo;
  const searchParams = useBusQuery();
  const activeTab = searchParams.get("tab") === "public-transit" ? "public-transit" : "shuttle";
  function tabHref(tab: "shuttle" | "public-transit") {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    return "?" + params.toString();
  }

  function switchTab(event: MouseEvent<HTMLAnchorElement>, tab: "shuttle" | "public-transit") {
    // Let the browser handle early clicks, new tabs and modified clicks.
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    replaceBusQuery("tab", tab);
    if (activeTab !== tab && tab === "shuttle") trackCampusAnalytics("shuttle_schedule_view", "tab");
  }

  return (
    <>
      <Container className="py-3 sm:py-4 bg-white border-b border-neutral-200 md:sticky md:top-[73px] md:z-30">
        <div className="m3-bus-tabs m3-segmented" data-selected-index={activeTab === "public-transit" ? 1 : 0} role="group" aria-label={dictionary.campus.menus.busTitle}>
          <a
            href={tabHref("shuttle")}
            onClick={(event) => switchTab(event, "shuttle")}
            aria-current={activeTab === "shuttle" ? "page" : undefined}
            aria-controls="m3-bus-panel"
            className="m3-segmented-option"
          >
            {text.shuttleTab}
          </a>
          <a
            href={tabHref("public-transit")}
            onClick={(event) => switchTab(event, "public-transit")}
            aria-current={activeTab === "public-transit" ? "page" : undefined}
            aria-controls="m3-bus-panel"
            className="m3-segmented-option"
          >
            {text.publicTransitTab}
          </a>
        </div>
      </Container>

      <div id="m3-bus-panel" data-bus-view={activeTab} role="region" aria-label={activeTab === "shuttle" ? text.shuttleTab : text.publicTransitTab}>
        {activeTab === "shuttle" && (shuttleContent ?? <ShuttleSection initialData={initialData} />)}
        {activeTab === "public-transit" && <PublicTransitSection />}
      </div>
    </>
  );
}
