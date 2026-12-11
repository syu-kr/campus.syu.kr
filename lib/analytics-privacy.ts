export const MEASUREMENT_ID = "G-SD8QFQWFVQ";
const DISABLED_KEY = "syu_analytics_disabled";
export const GA_DISABLE_FLAG = `ga-disable-${MEASUREMENT_ID}` as const;
export const ANALYTICS_PREFERENCE_EVENT = "syu-analytics-preference";
const DISABLED_COOKIE = "__Host-syu_analytics_disabled=true";
const COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
const disabledCookiePattern = new RegExp(`(?:^|;\\s*)${DISABLED_COOKIE}(?:;|$)`);
const privatePathPattern = /^\/(?:en\/)?(?:campus\/roommates(?:\/|$)|more\/meet\/[^/]+(?:\/|$))/;
const sharedTimetablePathPattern = /^\/(?:en\/)?academic\/timetable\/?$/;

export function isPrivateAnalyticsPath(pathname: string) {
  if (privatePathPattern.test(pathname)) return true;
  try {
    return privatePathPattern.test(decodeURIComponent(pathname));
  } catch {
    return false;
  }
}

export function isSharedTimetableAnalyticsUrl(url: URL) {
  if (!url.searchParams.has("share")) return false;
  try {
    return sharedTimetablePathPattern.test(decodeURIComponent(url.pathname));
  } catch {
    return false;
  }
}

let optedOutForDocument = false;

function localOptOutStored(browser: Window) {
  try {
    return browser.localStorage.getItem(DISABLED_KEY) === "true";
  } catch {
    return false;
  }
}

function cookieOptOutStored(browser: Window) {
  try {
    return disabledCookiePattern.test(browser.document.cookie);
  } catch {
    return false;
  }
}

function saveOptOutCookie(disabled: boolean) {
  try {
    document.cookie = `${DISABLED_COOKIE}; Path=/; Max-Age=${disabled ? COOKIE_MAX_AGE_SECONDS : 0}; SameSite=Lax; Secure`;
    return disabledCookiePattern.test(document.cookie) === disabled;
  } catch {
    return false;
  }
}

function notifyCookiePreferenceChanged() {
  try {
    const channel = new window.BroadcastChannel(ANALYTICS_PREFERENCE_EVENT);
    try {
      channel.postMessage(null);
    } finally {
      channel.close();
    }
  } catch {
    // Browsers without BroadcastChannel recheck when a document returns to focus.
  }
}

export function getAnalyticsEnabled(browser: Window = window) {
  return !optedOutForDocument && !localOptOutStored(browser) && !cookieOptOutStored(browser);
}

export function setAnalyticsEnabled(enabled: boolean) {
  if (!enabled) {
    (window as Window & { [GA_DISABLE_FLAG]?: true })[GA_DISABLE_FLAG] = true;
  }
  let storedLocally = false;
  try {
    if (enabled) window.localStorage.removeItem(DISABLED_KEY);
    else window.localStorage.setItem(DISABLED_KEY, "true");
    const value = window.localStorage.getItem(DISABLED_KEY);
    storedLocally = enabled ? value === null : value === "true";
  } catch {
    // The opt-out cookie covers browsers that cannot write to local storage.
  }

  if (!enabled) {
    const storedInCookie = !storedLocally && saveOptOutCookie(true);
    if (storedInCookie) notifyCookiePreferenceChanged();
    const saved = storedLocally || storedInCookie;
    optedOutForDocument = !saved;
    return saved;
  }

  if (localOptOutStored(window)) return false;
  const hadCookie = cookieOptOutStored(window);
  if (hadCookie && !saveOptOutCookie(false)) return false;
  if (!storedLocally && !hadCookie) return false;
  if (hadCookie) notifyCookiePreferenceChanged();
  optedOutForDocument = false;
  return true;
}

// An opt-out stops the current document. The privacy control reloads after re-enabling.
export function watchAnalyticsOptOut(browser: Window, onOptOut: () => void) {
  function syncStoredOptOut() {
    if (!getAnalyticsEnabled(browser)) onOptOut();
  }

  let channel: BroadcastChannel | undefined;
  function openPreferenceChannel() {
    if (channel) return;
    const Channel = (browser as Window & typeof globalThis).BroadcastChannel;
    if (!Channel) return;
    try {
      channel = new Channel(ANALYTICS_PREFERENCE_EVENT);
      channel.onmessage = () => {
        syncStoredOptOut();
        browser.dispatchEvent(new Event(ANALYTICS_PREFERENCE_EVENT));
      };
    } catch {
      // Focus and restoration checks cover browsers without BroadcastChannel.
    }
  }

  syncStoredOptOut();
  browser.addEventListener("focus", syncStoredOptOut);
  browser.addEventListener("visibilitychange", syncStoredOptOut);
  browser.addEventListener("pageshow", syncStoredOptOut);
  browser.addEventListener(ANALYTICS_PREFERENCE_EVENT, syncStoredOptOut);
  browser.addEventListener("storage", (event) => {
    if (event.key === DISABLED_KEY && event.newValue === "true") onOptOut();
  });
  openPreferenceChannel();
  browser.addEventListener("pageshow", openPreferenceChannel);
  browser.addEventListener("pagehide", () => {
    channel?.close();
    channel = undefined;
  });
}
