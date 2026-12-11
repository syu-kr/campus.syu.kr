import {
  GA_DISABLE_FLAG,
  MEASUREMENT_ID,
  getAnalyticsEnabled,
  isPrivateAnalyticsPath,
  isSharedTimetableAnalyticsUrl,
  watchAnalyticsOptOut,
} from "./analytics-privacy";

const PRODUCTION_HOST = "campus.syu.kr";

type AnalyticsWindow = Window & {
  [GA_DISABLE_FLAG]?: boolean;
  dataLayer?: IArguments[];
  gtag?: (...args: unknown[]) => void;
};

export interface CampusCampaign {
  source: string;
  medium: string;
  name: string;
}

export interface CampusAnalyticsOptions {
  manual: boolean;
  campaigns: readonly CampusCampaign[];
  nonce?: string;
  webVitals?: boolean;
  deploymentRevision?: string;
}

const campaignCode = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export function parseCampusCampaigns(value: string | undefined): CampusCampaign[] {
  if (!value) return [];
  try {
    const decoded: unknown = JSON.parse(value);
    if (!Array.isArray(decoded)) return [];
    return decoded.filter((value: unknown): value is CampusCampaign => {
      if (typeof value !== "object" || value === null) return false;
      const campaign = value as Partial<CampusCampaign>;
      return [campaign.source, campaign.medium, campaign.name].every(
        (part) => typeof part === "string" && campaignCode.test(part),
      );
    }).map(({ source, medium, name }) => ({ source, medium, name }));
  } catch {
    return [];
  }
}

export function isCampusAnalyticsPrivatePath(pathname: string) {
  if (isPrivateAnalyticsPath(pathname)) return true;
  try {
    return /^\/(?:en\/)?(?:campus\/(?:roommates|bus-info\/preview)(?:\/|$)|more\/meet\/[^/]+|admin(?:\/|$)|api(?:\/|$))/i.test(
      decodeURIComponent(pathname),
    );
  } catch {
    return true;
  }
}

function isPrivateLocation(url: URL) {
  return isCampusAnalyticsPrivatePath(url.pathname) || isSharedTimetableAnalyticsUrl(url);
}

function publicLocation(url: URL) {
  return url.origin + url.pathname;
}

function safeReferrer(input: string, origin: string, manual: boolean) {
  try {
    const referrer = new URL(input);
    if (referrer.protocol !== "https:" && referrer.protocol !== "http:") return "";
    return (!manual || referrer.origin === origin) && !isPrivateLocation(referrer)
      ? publicLocation(referrer)
      : referrer.origin;
  } catch {
    return "";
  }
}

function campaignParameters(url: URL, campaigns: readonly CampusCampaign[]) {
  const names = ["utm_source", "utm_medium", "utm_campaign"];
  if (names.some((name) => url.searchParams.getAll(name).length !== 1)) return {};
  const [source, medium, name] = names.map((key) => url.searchParams.get(key));
  return campaigns.some((campaign) => campaign.source === source && campaign.medium === medium && campaign.name === name)
    ? { campaign_source: source, campaign_medium: medium, campaign_name: name }
    : {};
}

type FeatureEvent =
  | ["cafeteria_restaurant_select", "su-lounge" | "manna"]
  | ["shuttle_schedule_view", "tab" | "route"]
  | ["site_search_result_click", "service" | "schedule" | "announcement" | "category"]
  | ["notice_source_open", "academic" | "scholarship" | "campus" | "sw" | "uisp"];

const featureKeys = {
  cafeteria_restaurant_select: "restaurant",
  shuttle_schedule_view: "action_type",
  site_search_result_click: "result_type",
  notice_source_open: "notice_category",
} as const;

const activeAnalytics = new WeakMap<Window, {
  event: (...event: FeatureEvent) => void;
  webVital: (name: string, value: number) => void;
}>();
const routeLocks = new WeakSet<Window>();

function lockCampusAnalytics(window: AnalyticsWindow) {
  if (!window[GA_DISABLE_FLAG]) {
    routeLocks.add(window);
    window[GA_DISABLE_FLAG] = true;
  }
}

function unlockCampusAnalytics(window: AnalyticsWindow) {
  if (routeLocks.delete(window)) delete window[GA_DISABLE_FLAG];
}

export function pauseCampusAnalytics() {
  if (typeof window !== "undefined") lockCampusAnalytics(window);
}

export function trackCampusAnalytics(...event: FeatureEvent) {
  if (typeof window !== "undefined") activeAnalytics.get(window)?.event(...event);
}

export function trackCampusWebVital(name: string, value: number) {
  if (typeof window !== "undefined") activeAnalytics.get(window)?.webVital(name, value);
}

function vitalRoute(pathname: string) {
  const route = pathname.replace(/^\/en(?=\/|$)/, "") || "/";
  if (route === "/" || route === "/campus/cafeteria" || route === "/campus/bus-info") return route;
  if (/^\/announcements\/[^/]+\/[^/]+$/.test(route)) return "/announcements/[category]/[id]";
  return null;
}

export function installCampusAnalytics(window: AnalyticsWindow, options: CampusAnalyticsOptions) {
  if (window.location.hostname !== PRODUCTION_HOST || activeAnalytics.has(window)) return;

  const document = window.document;
  const landing = new URL(window.location.href);
  const sampledRoute = options.manual && options.webVitals && Math.random() < 0.1 ? vitalRoute(landing.pathname) : null;
  const reportedVitals = new Set<string>();
  const originalReferrer = safeReferrer(document.referrer, landing.origin, options.manual);
  const campaign = options.manual && !isPrivateLocation(landing)
    ? campaignParameters(landing, options.campaigns)
    : {};
  let lastPublicPage: string | undefined;
  let lastVisit: string | undefined;
  let initialized = false;
  let legacySawSensitiveLocation = false;
  let documentOptedOut = window[GA_DISABLE_FLAG] === true && !routeLocks.has(window);

  const eligible = (url: URL) =>
    url.origin === landing.origin &&
    !isPrivateLocation(url) &&
    (options.manual || (!url.search && !url.hash));

  function stopForOptOut() {
    documentOptedOut = true;
    window[GA_DISABLE_FLAG] = true;
  }

  function checkOptOut() {
    if (!getAnalyticsEnabled(window)) stopForOptOut();
    return documentOptedOut;
  }

  function maySend() {
    return !checkOptOut() && !window[GA_DISABLE_FLAG];
  }

  function initialize(fields: { page_location: string; page_referrer: string }) {
    if (initialized) return;
    initialized = true;
    window.dataLayer ||= [];
    window.gtag = function () {
      // Preserve the command representation used by Google's tag bootstrap.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
    window.gtag("js", new Date());
    window.gtag("config", MEASUREMENT_ID, {
      ...fields,
      ...(options.manual ? { send_page_view: false, ...campaign } : {}),
    });
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
    if (options.nonce) script.nonce = options.nonce;
    document.head.appendChild(script);
  }

  function protectLocation(url: URL) {
    if (eligible(url)) return;
    if (!options.manual) legacySawSensitiveLocation = true;
    lockCampusAnalytics(window);
  }

  function observeLocation() {
    const url = new URL(window.location.href);
    if (!eligible(url)) {
      protectLocation(url);
      lastVisit = undefined;
      return;
    }
    // Stream-owned history events can still refer to the previous sensitive URL.
    if (legacySawSensitiveLocation || checkOptOut() || (!options.manual && window[GA_DISABLE_FLAG])) return;
    const page = publicLocation(url);
    const fields = {
      page_location: page,
      page_referrer: lastPublicPage ?? originalReferrer,
    };
    unlockCampusAnalytics(window);
    if (window[GA_DISABLE_FLAG] || lastVisit === page) return;

    if (!initialized) {
      initialize(fields);
    } else if (options.manual) {
      window.gtag?.("config", MEASUREMENT_ID, { ...fields, update: true, send_page_view: false });
    }
    if (options.manual) window.gtag?.("event", "page_view", fields);
    lastPublicPage = lastVisit = page;
  }

  function protectHistory(method: "pushState" | "replaceState") {
    const original = window.history[method];
    window.history[method] = function (this: History, data, unused, url) {
      protectLocation(new URL(window.location.href));
      if (url != null) {
        try {
          protectLocation(new URL(url, window.location.href));
        } catch {
          // Let the browser's history method handle an invalid destination.
        }
      }
      try {
        original.call(this, data, unused, url);
      } finally {
        observeLocation();
      }
    };
  }

  activeAnalytics.set(window, {
    webVital: (name, value) => {
      if (!sampledRoute || !initialized || !maySend() || reportedVitals.has(name) ||
        !["LCP", "INP", "CLS"].includes(name) || !Number.isFinite(value) || value < 0) return;
      const url = new URL(window.location.href);
      if (!eligible(url) || url.pathname !== landing.pathname) return;
      reportedVitals.add(name);
      const revision = options.deploymentRevision;
      window.gtag?.("event", "web_vital", {
        vital_name: name, vital_value: value, route_group: sampledRoute,
        page_location: url.origin + sampledRoute,
        ...(revision && /^[a-f0-9]{40}$/.test(revision) ? { deployment_revision: revision } : {}),
      });
    },
    event: (name, value) => {
      const url = new URL(window.location.href);
      if (!options.manual || !initialized || !maySend() || !eligible(url)) return;
      window.gtag?.("event", name, { [featureKeys[name]]: value, page_location: publicLocation(url) });
    },
  });
  watchAnalyticsOptOut(window, stopForOptOut);
  protectHistory("pushState");
  protectHistory("replaceState");
  window.addEventListener("popstate", observeLocation, true);
  window.addEventListener("hashchange", observeLocation, true);
  window.addEventListener("pageshow", observeLocation, true);
  observeLocation();
}
