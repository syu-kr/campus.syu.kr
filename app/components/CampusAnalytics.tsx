"use client";

import { useReportWebVitals } from "next/web-vitals";
import { useEffect } from "react";
import { installCampusAnalytics, trackCampusWebVital, type CampusAnalyticsOptions } from "@/lib/campus-analytics";

function reportWebVital({ name, value }: { name: string; value: number }) {
  trackCampusWebVital(name, value);
}

function CampusWebVitals() {
  useReportWebVitals(reportWebVital);
  return null;
}

export function CampusAnalytics({ manual, campaigns, nonce, webVitals, deploymentRevision }: CampusAnalyticsOptions) {
  useEffect(() => {
    installCampusAnalytics(window, { manual, campaigns, nonce, webVitals, deploymentRevision });
  }, [manual, campaigns, nonce, webVitals, deploymentRevision]);
  return manual && webVitals ? <CampusWebVitals /> : null;
}
