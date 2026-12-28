"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/app/components/Button";
import { Icon } from "@/app/components/Icon";
import { ANALYTICS_PREFERENCE_EVENT, getAnalyticsEnabled, setAnalyticsEnabled } from "@/lib/analytics-privacy";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(ANALYTICS_PREFERENCE_EVENT, onChange);
  window.addEventListener("focus", onChange);
  window.addEventListener("pageshow", onChange);
  window.addEventListener("visibilitychange", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(ANALYTICS_PREFERENCE_EVENT, onChange);
    window.removeEventListener("focus", onChange);
    window.removeEventListener("pageshow", onChange);
    window.removeEventListener("visibilitychange", onChange);
  };
}

export function AnalyticsPrivacyControl({ label, enabledLabel, disabledLabel, disableFailure, enableFailure }: {
  label: string;
  enabledLabel: string;
  disabledLabel: string;
  disableFailure: string;
  enableFailure: string;
}) {
  const enabled = useSyncExternalStore<boolean | null>(subscribe, getAnalyticsEnabled, () => null);
  const [failure, setFailure] = useState<"enable" | "disable" | null>(null);
  return (
    <>
      <Button
        variant="secondary"
        className="m3-analytics-choice mt-3 max-w-full"
        disabled={enabled === null}
        aria-pressed={enabled ?? undefined}
        aria-describedby={failure ? "analytics-preference-status" : undefined}
        onClick={() => {
          if (enabled === null) return;
          const saved = setAnalyticsEnabled(!enabled);
          setFailure(saved ? null : enabled ? "disable" : "enable");
          window.dispatchEvent(new Event(ANALYTICS_PREFERENCE_EVENT));
          if (saved && !enabled) window.location.reload();
        }}
      >
        <Icon name="check-circle" size={18} className={enabled ? "shrink-0" : "invisible shrink-0"} />
        <span>{label}{enabled !== null && (
          <span aria-hidden="true" className="whitespace-nowrap"> · {enabled ? enabledLabel : disabledLabel}</span>
        )}</span>
      </Button>
      <p id="analytics-preference-status" role="status" className={failure ? "mt-2 text-sm text-neutral-700" : undefined}>
        {failure === "disable" ? disableFailure : failure === "enable" ? enableFailure : null}
      </p>
    </>
  );
}
