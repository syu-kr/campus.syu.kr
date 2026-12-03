import type { PublicBanner } from "@/types/managed-content";

export const bannerMediaPattern = /^\/api\/content-media\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validBanner(value: unknown): value is PublicBanner {
  if (!value || typeof value !== "object") return false;
  const item = value as PublicBanner;
  return item.kind === "banner" && typeof item.id === "string" && Number.isSafeInteger(item.revision) &&
    ["home", "site-top", "popup"].includes(item.placement) && ["notice", "event", "ad"].includes(item.category) &&
    [item.title, item.description, item.imageAlt, item.imageDesktop, item.imageMobile, item.link].every(field => typeof field === "string") &&
    [item.imageDesktop, item.imageMobile].every(field => !field || bannerMediaPattern.test(field)) &&
    [item.startsAt, item.endsAt].every(field => field === null || (typeof field === "string" && Number.isFinite(Date.parse(field)))) &&
    typeof item.dismissible === "boolean" && Number.isFinite(item.priority);
}

type Subscriber = {
  placement: PublicBanner["placement"];
  recovered: boolean;
  publish: (now: number, banners?: PublicBanner[]) => void;
};

type Placement = PublicBanner["placement"];

let activePolling: ReturnType<typeof startPolling> | undefined;

export function subscribeToBanners(subscriber: Subscriber) {
  activePolling ??= startPolling();
  return activePolling.add(subscriber);
}

function startPolling() {
  const subscribers = new Set<Subscriber>();
  let request: AbortController | undefined;
  let requestTimer: number | undefined;
  let recoveryTimer: number | undefined;
  let recoveryAttempts = 0;
  let startQueued = false;
  let groupedUnavailable = false;

  function needsRecovery() {
    return [...subscribers].some(subscriber => !subscriber.recovered);
  }

  function fetchBanners(placements: ReadonlySet<Placement>, signal: AbortSignal) {
    const query = placements.size === 1
      ? `placement=${[...placements][0]}`
      : `placements=${[...placements].join(",")}`;
    return fetch(`/api/banners?${query}`, { signal, cache: "no-store" });
  }

  async function publishResponse(response: Response, placements: ReadonlySet<Placement>, signal: AbortSignal) {
    if (!response.ok) return;
    const body: unknown = await response.json();
    if (signal.aborted || !body || typeof body !== "object" || !("banners" in body) ||
        !Array.isArray(body.banners) || !body.banners.every(item => validBanner(item) && placements.has(item.placement))) return;
    const responseTime = Date.now();
    for (const subscriber of subscribers) {
      if (!placements.has(subscriber.placement)) continue;
      subscriber.recovered = true;
      subscriber.publish(responseTime, body.banners.filter(item => item.placement === subscriber.placement));
    }
  }

  async function readLegacyPlacements(signal: AbortSignal, recovering: boolean) {
    if (signal.aborted || document.visibilityState === "hidden") return;
    const placements = new Set([...subscribers].filter(subscriber => !recovering || !subscriber.recovered)
      .map(subscriber => subscriber.placement));
    await Promise.allSettled([...placements].map(async placement => {
      const single = new Set([placement]);
      await publishResponse(await fetchBanners(single, signal), single, signal);
    }));
  }

  async function poll(recovering = false) {
    if (!subscribers.size) return;
    const now = Date.now();
    for (const subscriber of subscribers) subscriber.publish(now);
    if (document.visibilityState === "hidden" || request) return;

    window.clearTimeout(recoveryTimer);
    recoveryTimer = undefined;
    const placements = new Set([...subscribers].map(subscriber => subscriber.placement));
    const controller = new AbortController();
    request = controller;
    requestTimer = window.setTimeout(() => controller.abort(), 8000);
    try {
      if (groupedUnavailable) {
        await readLegacyPlacements(controller.signal, recovering);
        return;
      }
      const response = await fetchBanners(placements, controller.signal);
      if (placements.size > 1 && response.status === 400) {
        const body: unknown = await response.json();
        if (body && typeof body === "object" && "error" in body && body.error === "Unknown placement") {
          groupedUnavailable = true;
          await readLegacyPlacements(controller.signal, recovering);
        }
        return;
      }
      await publishResponse(response, placements, controller.signal);
    } catch { /* Keep the last public snapshot through outages. */ }
    finally {
      window.clearTimeout(requestTimer);
      request = undefined;
      if (needsRecovery() && recoveryAttempts < 2) {
        recoveryTimer = window.setTimeout(() => void poll(true), ++recoveryAttempts * 1000);
      }
    }
  }

  const interval = window.setInterval(() => void poll(), 30_000);
  const onVisibility = () => { if (document.visibilityState === "visible") void poll(); };
  document.addEventListener("visibilitychange", onVisibility);

  return {
    add(subscriber: Subscriber) {
      if (!subscriber.recovered && !needsRecovery()) recoveryAttempts = 0;
      subscribers.add(subscriber);
      // Let all placements mounted in the same React commit share the first request.
      if (!subscriber.recovered && recoveryTimer === undefined && !startQueued) {
        startQueued = true;
        queueMicrotask(() => {
          startQueued = false;
          void poll();
        });
      }
      return () => {
        subscribers.delete(subscriber);
        if (subscribers.size) return;
        activePolling = undefined;
        request?.abort();
        window.clearTimeout(requestTimer);
        window.clearTimeout(recoveryTimer);
        window.clearInterval(interval);
        document.removeEventListener("visibilitychange", onVisibility);
      };
    },
  };
}
