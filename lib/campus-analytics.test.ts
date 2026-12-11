import { afterEach, describe, expect, it, vi } from "vitest";
import { ANALYTICS_PREFERENCE_EVENT } from "./analytics-privacy";
import { installCampusAnalytics, parseCampusCampaigns, pauseCampusAnalytics, trackCampusAnalytics, trackCampusWebVital } from "./campus-analytics";

const DISABLED = "ga-disable-G-SD8QFQWFVQ";
const options = { manual: true, campaigns: [], nonce: "test" };

function browser(path: string, referrer = "", host = "https://campus.syu.kr") {
  let href = new URL(path, host).href;
  const browserDocument = document.implementation.createHTMLDocument();
  Object.defineProperty(browserDocument, "referrer", { value: referrer });
  Object.defineProperty(browserDocument, "readyState", { value: "loading" });
  const append = vi.spyOn(browserDocument.head, "appendChild");
  const target = new EventTarget();
  const storage = new Map<string, string>();
  const history = {
    pushState: vi.fn((_data: unknown, _title: string, url?: string | URL | null) => {
      if (url != null) href = new URL(url, href).href;
    }),
    replaceState: vi.fn((_data: unknown, _title: string, url?: string | URL | null) => {
      if (url != null) href = new URL(url, href).href;
    }),
  };
  const window = Object.assign(target, {
    document: browserDocument,
    localStorage: { getItem: (key: string) => storage.get(key) ?? null },
    history,
    location: {
      get href() { return href; },
      get hostname() { return new URL(href).hostname; },
    },
  }) as unknown as Window & { [DISABLED]?: boolean; dataLayer?: IArguments[] };
  const commands = () => (window.dataLayer ?? []).map((entry) => Array.from(entry));
  return {
    append,
    window,
    storage,
    visit: (url: string) => window.history.pushState(null, "", url),
    replace: (url: string) => window.history.replaceState(null, "", url),
    changeHref: (url: string) => { href = new URL(url, href).href; },
    back: (url: string) => {
      href = new URL(url, href).href;
      window.dispatchEvent(new Event("popstate"));
    },
    commands,
    views: () => commands().filter(([verb, name]) => verb === "event" && name === "page_view"),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("GA4 runtime", () => {
  it("samples one metric per document without emitting an announcement ID or private path", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0.01);
    try {
      const { window, commands, visit } = browser("/en/announcements/academic/record-73");
      vi.stubGlobal("window", window);
      installCampusAnalytics(window, {
        ...options,
        webVitals: true,
        deploymentRevision: "057e40c40926df568cea2168ee9b9214e04776d8",
      });
      trackCampusWebVital("CLS", 0.12);
      trackCampusWebVital("CLS", 0.2);
      trackCampusWebVital("FCP", 100);
      visit("/en/more/meet/synthetic-room");
      trackCampusWebVital("INP", 200);
      expect(commands().filter(([, name]) => name === "web_vital")).toEqual([["event", "web_vital", {
        vital_name: "CLS", vital_value: 0.12, route_group: "/announcements/[category]/[id]",
        page_location: "https://campus.syu.kr/announcements/[category]/[id]",
        deployment_revision: "057e40c40926df568cea2168ee9b9214e04776d8",
      }]]);
    } finally {
      random.mockRestore();
    }
  });

  it("loads one script immediately without waiting for window load", () => {
    const { window, append, views } = browser("/campus/cafeteria");
    installCampusAnalytics(window, options);
    installCampusAnalytics(window, options);
    expect(append).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      async: true,
      src: "https://www.googletagmanager.com/gtag/js?id=G-SD8QFQWFVQ",
      nonce: "test",
    }));
    expect(views()).toHaveLength(1);
  });

  it.each(["https://campus.syu.kr.invalid", "http://localhost:3000"])("is inert on %s", (hostname) => {
    const { window, append, commands } = browser("/", "", hostname);
    installCampusAnalytics(window, options);
    expect(append).not.toHaveBeenCalled();
    expect(commands()).toEqual([]);
  });

  it("queues early path transitions, locale and back without counting tab/query changes", () => {
    const { window, visit, replace, back, views, commands } = browser("/campus/cafeteria?restaurant=manna");
    installCampusAnalytics(window, options);
    replace("/campus/cafeteria?restaurant=su-lounge#menu");
    visit("/campus/bus-info?tab=shuttle");
    visit("/en/campus/bus-info");
    back("/campus/bus-info?tab=public-transit");
    expect(views().map(([, , fields]) => fields.page_location)).toEqual([
      "https://campus.syu.kr/campus/cafeteria",
      "https://campus.syu.kr/campus/bus-info",
      "https://campus.syu.kr/en/campus/bus-info",
      "https://campus.syu.kr/campus/bus-info",
    ]);
    expect(commands().find(([verb]) => verb === "config")?.[2]).toMatchObject({ send_page_view: false });
    expect(JSON.stringify(commands())).not.toMatch(/[?]restaurant|[?]tab|#menu/);
  });

  it("keeps only exact approved first-arrival campaign triples", () => {
    const campaign = parseCampusCampaigns('[{"source":"club","medium":"qr","name":"welcome"},{"source":"private@example.test","medium":"qr","name":"bad"}]');
    expect(campaign).toEqual([{ source: "club", medium: "qr", name: "welcome" }]);
    const approved = browser("/?utm_source=club&utm_medium=qr&utm_campaign=welcome&search=never-send");
    installCampusAnalytics(approved.window, { ...options, campaigns: campaign });
    expect(approved.commands().at(1)?.[2]).toMatchObject({
      campaign_source: "club", campaign_medium: "qr", campaign_name: "welcome",
    });
    approved.visit("/academic?utm_source=bad");
    expect(approved.commands().filter(([, , fields]) => fields?.campaign_source)).toHaveLength(1);
    const rejected = browser("/?utm_source=club&utm_source=duplicate&utm_medium=qr&utm_campaign=welcome");
    installCampusAnalytics(rejected.window, { ...options, campaigns: campaign });
    expect(rejected.commands().at(1)?.[2]).not.toHaveProperty("campaign_source");
    expect(JSON.stringify(approved.commands())).not.toContain("never-send");
  });

  it.each([
    "/campus/roommates/private-post",
    "/en/campus/roommates/verify/finish",
    "/more/meet/private-room",
    "/en/more/meet/private-room",
    "/en/campus/%72oommates",
    "/admin",
    "/en/campus/bus-info/preview",
    "/academic/timetable?share=private-timetable",
    "/en/academic/%74imetable/?%73hare=private-timetable#tab",
  ])("never activates on a direct private visit (%s)", (path) => {
    const { window, append, views } = browser(path);
    installCampusAnalytics(window, options);
    expect(window[DISABLED]).toBe(true);
    expect(append).not.toHaveBeenCalled();
    expect(views()).toHaveLength(0);
  });

  it("resumes after a private route without sending the route, query, hash or previous private URL", () => {
    const { window, visit, back, views, commands } = browser("/campus?search=never-send",
      "https://campus.syu.kr/en/more/meet/private-referrer?phone=never-send#secret");
    vi.stubGlobal("window", window);
    installCampusAnalytics(window, options);
    pauseCampusAnalytics();
    visit("/en/more/meet/private-room?key=never-send#secret");
    trackCampusAnalytics("site_search_result_click", "service");
    expect(window[DISABLED]).toBe(true);
    back("/campus");
    expect(window[DISABLED]).toBeUndefined();
    trackCampusAnalytics("site_search_result_click", "service");
    expect(views()).toHaveLength(2);
    expect(views()[0][2]).toMatchObject({ page_referrer: "https://campus.syu.kr" });
    expect(commands().filter(([, name]) => name === "site_search_result_click")).toHaveLength(1);
    expect(JSON.stringify(commands())).not.toMatch(/private-room|private-referrer|never-send|secret/);
  });

  it("keeps a pre-existing analytics opt-out across private and public routes", () => {
    const { window, visit, append } = browser("/");
    window[DISABLED] = true;
    installCampusAnalytics(window, options);
    visit("/campus/roommates");
    visit("/campus");
    expect(window[DISABLED]).toBe(true);
    expect(append).not.toHaveBeenCalled();
  });

  it.each([false, true])("does not activate in a document with a stored opt-out (manual = %s)", (manual) => {
    const { window, storage, visit, append, commands } = browser("/academic");
    storage.set("syu_analytics_disabled", "true");
    installCampusAnalytics(window, { ...options, manual });
    visit("/en/campus/roommates");
    storage.clear();
    visit("/campus");
    expect(window[DISABLED]).toBe(true);
    expect(append).not.toHaveBeenCalled();
    expect(commands()).toEqual([]);
  });

  it("keeps a new preference opt-out when a route lock is released", () => {
    const { window, storage, back, visit, views, commands } = browser("/academic");
    vi.stubGlobal("window", window);
    installCampusAnalytics(window, options);
    visit("/academic/timetable?share=private-timetable");
    expect(window[DISABLED]).toBe(true);
    storage.set("syu_analytics_disabled", "true");
    window.dispatchEvent(new Event(ANALYTICS_PREFERENCE_EVENT));
    storage.clear();
    back("/academic");
    trackCampusAnalytics("site_search_result_click", "service");
    expect(window[DISABLED]).toBe(true);
    expect(views()).toHaveLength(1);
    expect(JSON.stringify(commands())).not.toMatch(/private-timetable|site_search_result_click/);
  });

  it("keeps an origin-only shared timetable referrer in both modes", () => {
    for (const manual of [false, true]) {
      const { window, commands } = browser("/campus", "https://campus.syu.kr/en/academic/%74imetable/?%73hare=private-timetable");
      installCampusAnalytics(window, { ...options, manual });
      expect(commands().at(1)?.[2].page_referrer).toBe("https://campus.syu.kr");
      expect(JSON.stringify(commands())).not.toContain("private-timetable");
    }
  });

  it("keeps a loaded legacy tag paused after an unsafe state until document reload", () => {
    const { window, visit, replace, append, views } = browser("/academic");
    const spy = vi.spyOn(window.history, "pushState");
    installCampusAnalytics(window, { ...options, manual: false });
    expect(append).toHaveBeenCalledOnce();
    replace("/academic?search=never-send");
    expect(window[DISABLED]).toBe(true);
    visit("/campus");
    expect(window[DISABLED]).toBe(true);
    expect(spy).toHaveBeenCalledOnce();
    expect(views()).toHaveLength(0);
  });

  it.each([
    "/campus/cafeteria?restaurant=manna",
    "/campus/bus-info?tab=shuttle",
    "/academic/announcements?page=2",
    "/academic/announcements?search=private-query",
    "/en/academic/graduation#private-fragment",
    "/en/academic/%74imetable/?%73hare=private-timetable#tab",
  ])("keeps every query and fragment blocked for the legacy stream (%s)", (path) => {
    const { window, visit, append, commands } = browser(path);
    installCampusAnalytics(window, { ...options, manual: false });
    visit("/campus/cafeteria");
    expect(append).not.toHaveBeenCalled();
    expect(commands()).toEqual([]);
    expect(window[DISABLED]).toBe(true);
  });

  it.each(["pushState", "replaceState"] as const)("sets the disable flag before a private %s", (method) => {
    const { window } = browser("/academic");
    const original = window.history[method];
    window.history[method] = function (...args) {
      expect(window[DISABLED]).toBe(true);
      return original.apply(this, args);
    };
    installCampusAnalytics(window, { ...options, manual: false });
    window.history[method](null, "", "/academic/timetable?share=private-timetable");
    expect(window[DISABLED]).toBe(true);
  });

  it("blocks legacy history reads of the current URL before hashchange is dispatched", () => {
    const { window, changeHref, replace } = browser("/academic");
    const original = window.history.replaceState;
    window.history.replaceState = function (...args) {
      expect(window[DISABLED]).toBe(true);
      return original.apply(this, args);
    };
    installCampusAnalytics(window, { ...options, manual: false });
    changeHref("#private-fragment");
    replace("/campus");
    expect(window[DISABLED]).toBe(true);
  });

  it("retains the legacy public referrer path after removing query and fragment", () => {
    const { window, commands, append } = browser("/academic/timetable", "https://example.test/public?private=query#fragment");
    installCampusAnalytics(window, { ...options, manual: false });
    expect(append).toHaveBeenCalledOnce();
    expect(commands().at(1)).toEqual(["config", "G-SD8QFQWFVQ", {
      page_location: "https://campus.syu.kr/academic/timetable", page_referrer: "https://example.test/public",
    }]);
  });
});
