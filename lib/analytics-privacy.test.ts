import { afterEach, describe, expect, it, vi } from "vitest";
import { ANALYTICS_PREFERENCE_EVENT, GA_DISABLE_FLAG, getAnalyticsEnabled, setAnalyticsEnabled, watchAnalyticsOptOut } from "./analytics-privacy";

const storageKey = "syu_analytics_disabled";
const disableCookie = "__Host-syu_analytics_disabled=true";

function preferenceBrowser({ storageBlocked = false, cookieBlocked = false, initialCookie = "" } = {}) {
  let cookie = initialCookie;
  const storage = new Map<string, string>();
  const channels: TestChannel[] = [];
  class TestChannel {
    onmessage?: () => void;
    close = vi.fn();
    postMessage = vi.fn();
    constructor(readonly name: string) { channels.push(this); }
  }
  const browserDocument = {
    get cookie() {
      if (cookieBlocked) throw new Error("cookie access blocked");
      return cookie;
    },
    set cookie(value: string) {
      if (cookieBlocked) throw new Error("cookie access blocked");
      cookie = value.includes("Max-Age=0") ? "" : value.split(";")[0];
    },
  };
  const browser = Object.assign(new EventTarget(), {
    document: browserDocument,
    BroadcastChannel: TestChannel,
    get localStorage() {
      return {
        getItem: (key: string) => {
          if (storageBlocked) throw new Error("local storage blocked");
          return storage.get(key) ?? null;
        },
        setItem: (key: string, value: string) => {
          if (storageBlocked) throw new Error("local storage blocked");
          storage.set(key, value);
        },
        removeItem: (key: string) => {
          if (storageBlocked) throw new Error("local storage blocked");
          storage.delete(key);
        },
      };
    },
  }) as unknown as Window & { [GA_DISABLE_FLAG]?: boolean };
  vi.stubGlobal("window", browser);
  vi.stubGlobal("document", browserDocument);
  return {
    browser,
    browserDocument,
    channels,
    storage,
    updateRestrictions: (blocked: boolean) => {
      storageBlocked = blocked;
      cookieBlocked = blocked;
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("analytics opt-out preference", () => {
  it("uses local storage and leaves cookies alone when allowed", () => {
    const { browser, browserDocument, storage } = preferenceBrowser();
    expect(getAnalyticsEnabled()).toBe(true);
    expect(setAnalyticsEnabled(false)).toBe(true);
    expect(browser[GA_DISABLE_FLAG]).toBe(true);
    expect(storage.get(storageKey)).toBe("true");
    expect(browserDocument.cookie).toBe("");
    expect(getAnalyticsEnabled()).toBe(false);
    expect(setAnalyticsEnabled(true)).toBe(true);
    expect(getAnalyticsEnabled()).toBe(true);
    expect(browser[GA_DISABLE_FLAG]).toBe(true);
  });

  it("recognizes a cookie and clears it via re-enable when storage is blocked", () => {
    const { browserDocument, channels } = preferenceBrowser({ storageBlocked: true });
    expect(setAnalyticsEnabled(false)).toBe(true);
    expect(browserDocument.cookie).toBe(disableCookie);
    expect(getAnalyticsEnabled()).toBe(false);
    expect(channels[0].name).toBe(ANALYTICS_PREFERENCE_EVENT);
    expect(channels[0].postMessage).toHaveBeenCalledWith(null);
    expect(channels[0].close).toHaveBeenCalledOnce();
    expect(setAnalyticsEnabled(true)).toBe(true);
    expect(browserDocument.cookie).toBe("");
    expect(channels[1].postMessage).toHaveBeenCalledWith(null);
    expect(getAnalyticsEnabled()).toBe(true);
  });

  it("stops the document and reports a write failure when both stores are blocked", () => {
    const { browser, updateRestrictions } = preferenceBrowser({ storageBlocked: true, cookieBlocked: true });
    try {
      expect(setAnalyticsEnabled(false)).toBe(false);
      expect(browser[GA_DISABLE_FLAG]).toBe(true);
      expect(getAnalyticsEnabled()).toBe(false);
      expect(setAnalyticsEnabled(true)).toBe(false);
      expect(getAnalyticsEnabled()).toBe(false);
    } finally {
      updateRestrictions(false);
      setAnalyticsEnabled(true);
    }
  });

  it.each([false, true])("honors the cookie when local storage blocked = %s", (storageBlocked) => {
    const { browser } = preferenceBrowser({ storageBlocked, initialCookie: `other=x; ${disableCookie}; locale=en` });
    const optOut = vi.fn();
    watchAnalyticsOptOut(browser, optOut);
    expect(getAnalyticsEnabled()).toBe(false);
    expect(optOut).toHaveBeenCalledOnce();
  });

  it("stops on a local storage change from another tab", () => {
    const { browser } = preferenceBrowser();
    const optOut = vi.fn();
    watchAnalyticsOptOut(browser, optOut);
    browser.dispatchEvent(new StorageEvent("storage", { key: storageKey, newValue: "true" }));
    expect(optOut).toHaveBeenCalledOnce();
  });

  it("rechecks cookie updates across tabs and restores synchronization on pageshow", () => {
    const { browser, browserDocument, channels } = preferenceBrowser({
      storageBlocked: true,
      initialCookie: `unrelated_${disableCookie}`,
    });
    const optOut = vi.fn();
    const preferenceChanged = vi.fn();
    browser.addEventListener(ANALYTICS_PREFERENCE_EVENT, preferenceChanged);
    watchAnalyticsOptOut(browser, optOut);
    channels[0].onmessage?.();
    expect(optOut).not.toHaveBeenCalled();
    browserDocument.cookie = disableCookie;
    channels[0].onmessage?.();
    expect(optOut).toHaveBeenCalled();
    expect(preferenceChanged).toHaveBeenCalledTimes(2);
    browser.dispatchEvent(new Event("pagehide"));
    expect(channels[0].close).toHaveBeenCalledOnce();
    optOut.mockClear();
    browser.dispatchEvent(new Event("pageshow"));
    expect(channels).toHaveLength(2);
    expect(optOut).toHaveBeenCalledOnce();
  });

  it.each(["focus", "visibilitychange"] as const)("checks preferences again on %s", (event) => {
    const { browser, browserDocument } = preferenceBrowser();
    const optOut = vi.fn();
    watchAnalyticsOptOut(browser, optOut);
    browserDocument.cookie = disableCookie;
    browser.dispatchEvent(new Event(event));
    expect(optOut).toHaveBeenCalledOnce();
  });
});
