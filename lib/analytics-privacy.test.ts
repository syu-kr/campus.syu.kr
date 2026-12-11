// @vitest-environment node
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { GOOGLE_ANALYTICS_SCRIPT } from "./analytics-privacy";

const disableFlag = "ga-disable-G-SD8QFQWFVQ";

function runAnalytics(referrer = "", pathname = "/academic", optedOut = false, {
  cookie = "",
  localStorageError = false,
} = {}) {
  const listeners = new Map<string, (event?: unknown) => void>();
  const appendScript = vi.fn();
  const timers: (() => void)[] = [];
  const channels: TestChannel[] = [];
  class TestChannel {
    onmessage?: () => void;
    close = vi.fn();
    constructor() { channels.push(this); }
  }
  const window = {
    [disableFlag]: undefined as boolean | undefined,
    dataLayer: [] as IArguments[],
    location: new URL("https://campus.syu.kr" + pathname),
    localStorage: { getItem: () => {
      if (localStorageError) throw new Error("browser storage unavailable");
      return optedOut ? "true" : "granted";
    } },
    BroadcastChannel: TestChannel,
    dispatchEvent: vi.fn(),
    history: { pushState: vi.fn(), replaceState: vi.fn() },
    addEventListener: (type: string, callback: (event?: unknown) => void) => {
      const previous = listeners.get(type);
      listeners.set(type, (event) => { previous?.(event); callback(event); });
    },
    setTimeout: (callback: () => void) => timers.push(callback),
  };
  const pushState = window.history.pushState;
  const replaceState = window.history.replaceState;
  const document = {
    cookie,
    referrer,
    readyState: "complete",
    createElement: vi.fn(() => ({})),
    head: { appendChild: appendScript },
  };
  runInNewContext(GOOGLE_ANALYTICS_SCRIPT, { window, document, URL, Event });
  return { window, document, listeners, channels, appendScript, timers, pushState, replaceState };
}

describe("analytics bootstrap", () => {
  it.each([
    "/campus/roommates/verify/finish",
    "/en/campus/roommates/private-user",
    "/en/more/meet/private-room",
    "/en/campus/%72oommates/private-user",
    "/academic/timetable?share=private-timetable",
  ])("keeps sensitive referrers origin-only for %s", (pathname) => {
    const referrer = new URL(pathname, "https://campus.syu.kr");
    referrer.searchParams.set("secret", "private-token");
    referrer.hash = "private-fragment";
    const { window, appendScript, timers } = runAnalytics(referrer.href);
    expect(Array.from(window.dataLayer[1])).toEqual([
      "config", "G-SD8QFQWFVQ", {
        page_location: "https://campus.syu.kr/academic",
        page_referrer: "https://campus.syu.kr",
      },
    ]);
    timers[0]();
    expect(appendScript).toHaveBeenCalledOnce();
  });

  it("keeps the public referrer path without its query or fragment", () => {
    const data = runAnalytics("https://campus.syu.kr/academic?s=private-query#tab");
    expect(data.window.dataLayer[1][2].page_referrer).toBe("https://campus.syu.kr/academic");
  });

  it("does not queue or load analytics on a parameterized or private entry or stored opt-out", () => {
    const privateEntry = runAnalytics("", "/en/campus/roommates/verify");
    const sharedTimetable = runAnalytics("", "/en/academic/%74imetable/?%73hare=private-timetable#tab");
    const publicSearch = runAnalytics("", "/en/academic/announcements?search=private-query");
    const publicFragment = runAnalytics("", "/en/academic/graduation#private-fragment");
    const explicitOptOut = runAnalytics("", "/academic", true);
    for (const test of [privateEntry, sharedTimetable, publicSearch, publicFragment, explicitOptOut]) {
      expect(test.window[disableFlag]).toBe(true);
      expect(test.window.dataLayer).toHaveLength(0);
      expect(test.timers).toHaveLength(0);
      expect(test.appendScript).not.toHaveBeenCalled();
    }
  });

  it("still starts analytics for a timetable without a share identifier", () => {
    const data = runAnalytics("", "/academic/timetable");
    expect(data.window[disableFlag]).not.toBe(true);
    data.timers[0]();
    expect(data.appendScript).toHaveBeenCalledOnce();
  });

  it.each([
    ["pushState", "/en/campus/roommates/private-detail?token=synthetic"],
    ["pushState", "/academic/timetable?share=private-timetable"],
    ["replaceState", "/en/campus/roommates/private-detail?token=synthetic"],
    ["replaceState", "/en/academic/timetable?share=private-timetable"],
    ["pushState", "/en/academic/uisp-notices?returnTo=%2Facademic%2Ftimetable%3Fshare%3Dprivate-timetable"],
    ["replaceState", "/en/academic/announcements?search=private-query"],
  ] as const)("disables before a sensitive %s to %s and skips a queued script load", (method, href) => {
    const data = runAnalytics();
    data[method].mockImplementation(() => expect(data.window[disableFlag]).toBe(true));
    data.window.history[method]({}, "", href);
    expect(data[method]).toHaveBeenCalledOnce();
    data.timers[0]();
    expect(data.appendScript).not.toHaveBeenCalled();
  });

  it("disables when the browser enters a fragment after the tag has loaded", () => {
    const data = runAnalytics();
    data.timers[0]();
    expect(data.appendScript).toHaveBeenCalledOnce();
    data.window.location.hash = "private-fragment";
    data.listeners.get("hashchange")?.();
    expect(data.window[disableFlag]).toBe(true);
  });

  it("remains disabled when browser history returns from a sensitive page", () => {
    const data = runAnalytics();
    data.window.location.href = "https://campus.syu.kr/en/academic/timetable?share=private-timetable";
    data.listeners.get("popstate")?.();
    data.window.location.href = "https://campus.syu.kr/academic";
    data.listeners.get("popstate")?.();
    expect(data.window[disableFlag]).toBe(true);
    data.timers[0]();
    expect(data.appendScript).not.toHaveBeenCalled();
  });

  it("honors explicit opt-out from another tab before a queued loader runs", () => {
    const data = runAnalytics();
    data.listeners.get("storage")?.({ key: "syu_analytics_disabled", newValue: "true" });
    expect(data.window[disableFlag]).toBe(true);
    data.timers[0]();
    expect(data.appendScript).not.toHaveBeenCalled();
  });

  it.each([false, true])("keeps both analytics queues empty for the opt-out cookie when storage access fails = %s", (localStorageError) => {
    const data = runAnalytics("", "/academic", false, { cookie: "other=x; __Host-syu_analytics_disabled=true; locale=en", localStorageError });
    expect(data.window[disableFlag]).toBe(true);
    expect(data.window.dataLayer).toHaveLength(0);
    expect(data.timers).toHaveLength(0);
  });

  it("rechecks the cookie after a tab message and during document restoration", () => {
    const data = runAnalytics("", "/academic", false, { cookie: "unrelated___Host-syu_analytics_disabled=true" });
    data.channels[0].onmessage?.();
    expect(data.window[disableFlag]).not.toBe(true);
    data.document.cookie = "__Host-syu_analytics_disabled=true";
    data.channels[0].onmessage?.();
    expect(data.window[disableFlag]).toBe(true);
    expect(data.window.dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({ type: "syu-analytics-preference" }));
    data.timers[0]();
    expect(data.appendScript).not.toHaveBeenCalled();

    const restored = runAnalytics();
    restored.listeners.get("pagehide")?.();
    expect(restored.channels[0].close).toHaveBeenCalledOnce();
    restored.document.cookie = data.document.cookie;
    restored.listeners.get("pageshow")?.();
    expect(restored.channels).toHaveLength(2);
    expect(restored.window[disableFlag]).toBe(true);
  });
});
