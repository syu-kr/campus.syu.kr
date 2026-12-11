const MEASUREMENT_ID = "G-SD8QFQWFVQ";
const DISABLED_KEY = "syu_analytics_disabled";
const GA_DISABLE_FLAG = `ga-disable-${MEASUREMENT_ID}` as const;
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

let optedOutForDocument = false;

function localOptOutStored() {
  try {
    return window.localStorage.getItem(DISABLED_KEY) === "true";
  } catch {
    return false;
  }
}

function cookieOptOutStored() {
  try {
    return disabledCookiePattern.test(document.cookie);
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

export function getAnalyticsEnabled() {
  return !optedOutForDocument && !localOptOutStored() && !cookieOptOutStored();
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

  if (localOptOutStored()) return false;
  const hadCookie = cookieOptOutStored();
  if (hadCookie && !saveOptOutCookie(false)) return false;
  if (!storedLocally && !hadCookie) return false;
  if (hadCookie) notifyCookiePreferenceChanged();
  optedOutForDocument = false;
  return true;
}

// Keep the same stored-denial checks and tab notifications in a rollback bootstrap.
const ANALYTICS_OPT_OUT_BOOTSTRAP = `
  var disabledKey = ${JSON.stringify(DISABLED_KEY)};
  var disabledCookie = ${disabledCookiePattern};
  function optOutStored() {
    try { if (window.localStorage.getItem(disabledKey) === 'true') return true; }
    catch {}
    try { return disabledCookie.test(document.cookie); }
    catch { return false; }
  }
  function syncStoredOptOut() {
    if (optOutStored()) window[disableFlag] = true;
  }
  syncStoredOptOut();
  window.addEventListener('pageshow', syncStoredOptOut);
  window.addEventListener('focus', syncStoredOptOut);
  window.addEventListener('visibilitychange', syncStoredOptOut);
  window.addEventListener('storage', function (event) {
    if (event.key === disabledKey && event.newValue === 'true') window[disableFlag] = true;
  });
  var preferenceEvent = ${JSON.stringify(ANALYTICS_PREFERENCE_EVENT)};
  var preferenceChannel;
  function openPreferenceChannel() {
    if (preferenceChannel || !window.BroadcastChannel) return;
    try {
      preferenceChannel = new window.BroadcastChannel(preferenceEvent);
      preferenceChannel.onmessage = function () {
        syncStoredOptOut();
        window.dispatchEvent(new Event(preferenceEvent));
      };
    } catch {}
  }
  openPreferenceChannel();
  window.addEventListener('pageshow', openPreferenceChannel);
  window.addEventListener('pagehide', function () {
    if (!preferenceChannel) return;
    preferenceChannel.close();
    preferenceChannel = undefined;
  });
`;

export const GOOGLE_ANALYTICS_SCRIPT = `
(function initializeGoogleAnalytics() {
  if (window.location.hostname !== 'campus.syu.kr') return;
  var disableFlag = ${JSON.stringify(GA_DISABLE_FLAG)};
  ${ANALYTICS_OPT_OUT_BOOTSTRAP}
  var pathPattern = ${privatePathPattern};
  var sharedTimetablePath = ${sharedTimetablePathPattern};
  function isPrivatePath(pathname) {
    if (pathPattern.test(pathname)) return true;
    try { return pathPattern.test(decodeURIComponent(pathname)); }
    catch { return false; }
  }
  function isPrivateUrl(url) {
    if (isPrivatePath(url.pathname)) return true;
    if (!url.searchParams.has('share')) return false;
    try { return sharedTimetablePath.test(decodeURIComponent(url.pathname)); }
    catch { return false; }
  }
  function blocksAutomaticEvents(url) {
    // The vendor tag can read raw URL parameters when creating its own events.
    return Boolean(url.search || url.hash || isPrivateUrl(url));
  }
  function protectPrivateNavigation(url) {
    if (blocksAutomaticEvents(new URL(window.location.href))) window[disableFlag] = true;
    if (url == null) return;
    try {
      if (blocksAutomaticEvents(new URL(url, window.location.href))) window[disableFlag] = true;
    } catch {}
  }
  protectPrivateNavigation();
  if (window[disableFlag]) return;

  ['pushState', 'replaceState'].forEach(function (method) {
    var original = window.history[method];
    window.history[method] = function (state, title, url) {
      protectPrivateNavigation(url);
      return original.apply(this, arguments);
    };
  });
  window.addEventListener('popstate', function () { protectPrivateNavigation(); }, true);
  window.addEventListener('hashchange', function () { protectPrivateNavigation(); }, true);
  window.addEventListener('pageshow', function () { protectPrivateNavigation(); });

  window.dataLayer = window.dataLayer || [];
  window.gtag = function(){window.dataLayer.push(arguments);};
  var pageReferrer = '';
  if (document.referrer) {
    try {
      var referrerUrl = new URL(document.referrer);
      if (referrerUrl.protocol === 'https:' || referrerUrl.protocol === 'http:') {
        pageReferrer = referrerUrl.origin + (isPrivateUrl(referrerUrl) ? '' : referrerUrl.pathname);
      }
    } catch {}
  }
  window.gtag('js', new Date());
  window.gtag('config', '${MEASUREMENT_ID}', {
    page_location: window.location.origin + window.location.pathname,
    page_referrer: pageReferrer
  });

  function scheduleLoad() {
    window.setTimeout(function () {
      protectPrivateNavigation();
      if (window[disableFlag] || optOutStored()) return;
      var script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}';
      document.head.appendChild(script);
    }, 4000);
  }
  if (document.readyState === 'complete') scheduleLoad();
  else window.addEventListener('load', scheduleLoad, { once: true });
})();
`;
