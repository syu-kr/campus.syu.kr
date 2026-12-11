import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RootLayout, { generateMetadata } from "./layout";

const request = vi.hoisted(() => ({ pathname: "/", locale: "ko" }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-syu-pathname": request.pathname, "x-syu-locale": request.locale }),
}));
vi.mock("next/script", () => ({
  default: ({ id, dangerouslySetInnerHTML }: {
    id: string;
    dangerouslySetInnerHTML?: { __html: string };
  }) => <script id={id} dangerouslySetInnerHTML={dangerouslySetInnerHTML} />,
}));
vi.mock("./components/Header", () => ({ Header: () => null }));
vi.mock("./components/Footer", () => ({ Footer: () => null }));
vi.mock("./components/BottomNav", () => ({ BottomNav: () => null }));
vi.mock("./components/NotificationPermissionPrompt", () => ({
  NotificationPermissionPrompt: () => null,
}));
vi.mock("./components/LocaleProvider", () => ({ LocaleProvider: () => null }));
vi.mock("./providers", () => ({ Providers: () => null }));

async function renderDocument() {
  const html = renderToStaticMarkup(await RootLayout({ children: null }));
  return new DOMParser().parseFromString(html, "text/html");
}

const ANALYTICS_DISABLE_KEY = "ga-disable-G-SD8QFQWFVQ";

function runAnalyticsBootstrap(
  script: string,
  href: string,
  referrer = "",
  disabled = false,
  readyState: DocumentReadyState = "complete",
) {
  const analyticsWindow = {
    location: new URL(href),
    history: { pushState: vi.fn(), replaceState: vi.fn() },
    localStorage: { getItem: vi.fn(() => null) },
    dataLayer: undefined as IArguments[] | undefined,
    gtag: undefined as ((...args: unknown[]) => void) | undefined,
    [ANALYTICS_DISABLE_KEY]: disabled,
    setTimeout: vi.fn(),
    addEventListener: vi.fn(),
  };
  const analyticsDocument = {
    referrer,
    readyState,
    head: { appendChild: vi.fn() },
    createElement: vi.fn(() => ({})),
  };
  new Function("window", "document", script)(analyticsWindow, analyticsDocument);
  const dispatchWindowLoad = () => {
    const listener = analyticsWindow.addEventListener.mock.calls.find(([event]) => event === "load");
    expect(listener).toBeDefined();
    listener![1]();
  };
  return { analyticsWindow, analyticsDocument, dispatchWindowLoad };
}

async function getAnalyticsScript() {
  const document = await renderDocument();
  const script = document.querySelector("#google-analytics")?.textContent;
  expect(script).toBeTruthy();
  return script!;
}

beforeEach(() => { request.pathname = "/"; request.locale = "ko"; vi.stubEnv("NODE_ENV", "production"); });
afterEach(() => { vi.unstubAllEnvs(); });

describe("search engine ownership verification", () => {
  it("installs search return capture in the initial head before interactive content", async () => {
    const document = await renderDocument();
    const script = document.head.querySelector("#search-return-bootstrap");
    expect(script?.textContent).toContain("syu-campus-search-return");
    expect(script?.textContent).toContain("document.addEventListener('click'");
  });
  it("uses the English homepage URL without replacing the root title template", async () => {
    request.locale = "en";
    request.pathname = "/en";
    expect(await generateMetadata()).toMatchObject({
      title: { template: "%s" },
      alternates: { canonical: "/en" },
      openGraph: { url: "https://campus.syu.kr/en", locale: "en_US", images: [expect.any(Object)] },
      twitter: { images: ["/images/syu-campus-app-icon-512-m3-smile.png"] },
    });
  });

  it("renders configured tokens in the initial head while preserving Google verification", async () => {
    vi.stubEnv("NAVER_SITE_VERIFICATION", "  test-naver-token  ");
    vi.stubEnv("BING_SITE_VERIFICATION", "\ttest-bing-token\n");
    const document = await renderDocument();

    expect(document.head.querySelector('meta[name="naver-site-verification"]')?.getAttribute("content"))
      .toBe("test-naver-token");
    expect(document.head.querySelector('meta[name="msvalidate.01"]')?.getAttribute("content"))
      .toBe("test-bing-token");
    expect(document.body.querySelector('meta[name="naver-site-verification"], meta[name="msvalidate.01"]'))
      .toBeNull();
    expect(document.head.querySelector('meta[name="google-site-verification"]')?.getAttribute("content"))
      .toBe("Gy1EGZh0gfxtv6UGI1szYk9uo1YzjaDMyoHRca7EZj4");
    expect((await generateMetadata()).verification?.google)
      .toBe("5Ow1OdBZo0zgRn7w0rscMVMBYlw71tIxaw79JoYgCfY");
  });

  it.each([undefined, "", " \t\n "])("omits missing or blank tokens (%j)", async (value) => {
    vi.stubEnv("NAVER_SITE_VERIFICATION", value);
    vi.stubEnv("BING_SITE_VERIFICATION", value);
    const document = await renderDocument();

    expect(document.querySelector('meta[name="naver-site-verification"], meta[name="msvalidate.01"]'))
      .toBeNull();
  });

  it("allows independent verification and preserves roommate analytics suppression", async () => {
    vi.stubEnv("NAVER_SITE_VERIFICATION", "test-naver-token");
    vi.stubEnv("BING_SITE_VERIFICATION", "");
    request.pathname = "/en/campus/roommates";
    const document = await renderDocument();

    expect(document.head.querySelector('meta[name="naver-site-verification"]')?.getAttribute("content"))
      .toBe("test-naver-token");
    expect(document.querySelector('meta[name="msvalidate.01"]')).toBeNull();
    expect(document.querySelector("#google-analytics")).toBeNull();
  });
});

describe("Site analytics privacy", () => {
  it.each(["http://127.0.0.1:4180/", "https://campus-preview.example/", "https://campus.syu.kr.attacker.test/"])("does not initialize analytics outside the production host (%s)", async (href) => {
    const { analyticsWindow, analyticsDocument } = runAnalyticsBootstrap(await getAnalyticsScript(), href);
    expect(analyticsWindow.dataLayer).toBeUndefined();
    expect(analyticsWindow.gtag).toBeUndefined();
    expect(analyticsWindow.setTimeout).not.toHaveBeenCalled();
    expect(analyticsWindow.addEventListener).not.toHaveBeenCalled();
    expect(analyticsDocument.head.appendChild).not.toHaveBeenCalled();
  });

  it.each(["http://127.0.0.1:4180", "http://localhost:3000", "https://campus-preview.vercel.app"])("does not collect local or preview traffic from %s", async (origin) => {
    const script = await getAnalyticsScript();
    const { analyticsWindow } = runAnalyticsBootstrap(script, origin);
    expect(analyticsWindow.gtag).toBeUndefined();
    expect(analyticsWindow.setTimeout).not.toHaveBeenCalled();
  });
  it("does not send local development traffic to analytics", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect((await renderDocument()).querySelector("#google-analytics")).toBeNull();
  });
  it.each([
    "/more/meet/dummy-private-invite",
    "/en/more/meet/dummy-private-invite/",
    "/campus/roommates",
    "/campus/roommates/verify/finish",
    "/en/campus/roommates",
    "/en/campus/roommates/verify/finish",
  ])("omits the analytics script from private initial HTML (%s)", async (pathname) => {
    request.pathname = pathname;
    expect((await renderDocument()).querySelector("#google-analytics")).toBeNull();
  });

  it.each(["/more/meet", "/en/more/meet", "/more/meeting"])(
    "keeps ordinary public analytics (%s)", async (pathname) => {
      request.pathname = pathname;
      expect((await renderDocument()).querySelector("#google-analytics")).not.toBeNull();
    },
  );

  it.each([
    "/more/meet/dummy-private-invite",
    "/en/more/meet/dummy-private-invite",
    "/campus/roommates",
    "/campus/roommates/verify/finish",
    "/en/campus/roommates",
    "/en/campus/roommates/verify/finish",
  ])("stops a delayed bootstrap before any private config is queued (%s)", async (pathname) => {
    const { analyticsWindow, analyticsDocument } = runAnalyticsBootstrap(
      await getAnalyticsScript(), `https://campus.syu.kr${pathname}?private=query#fragment`,
    );
    expect(analyticsWindow[ANALYTICS_DISABLE_KEY]).toBe(true);
    expect(analyticsWindow.dataLayer).toBeUndefined();
    expect(analyticsWindow.gtag).toBeUndefined();
    expect(analyticsWindow.setTimeout).not.toHaveBeenCalled();
    expect(analyticsDocument.head.appendChild).not.toHaveBeenCalled();
  });

  it("keeps analytics disabled after returning to a public route in the same document", async () => {
    const { analyticsWindow } = runAnalyticsBootstrap(
      await getAnalyticsScript(), "https://campus.syu.kr/more", "", true,
    );
    expect(analyticsWindow.dataLayer).toBeUndefined();
    expect(analyticsWindow.setTimeout).not.toHaveBeenCalled();
  });

  it.each(["/", "/en"])("waits for window load and the delay before loading the public tag (%s)", async (pathname) => {
    const { analyticsWindow, analyticsDocument, dispatchWindowLoad } = runAnalyticsBootstrap(
      await getAnalyticsScript(), `https://campus.syu.kr${pathname}`, "", false, "loading",
    );
    expect(analyticsWindow.gtag).toEqual(expect.any(Function));
    expect(analyticsWindow.setTimeout).not.toHaveBeenCalled();
    expect(analyticsDocument.head.appendChild).not.toHaveBeenCalled();
    expect(analyticsWindow.addEventListener).toHaveBeenCalledWith("load", expect.any(Function), { once: true });

    dispatchWindowLoad();
    expect(analyticsWindow.setTimeout).toHaveBeenCalledExactlyOnceWith(expect.any(Function), 4000);
    expect(analyticsDocument.head.appendChild).not.toHaveBeenCalled();

    analyticsWindow.setTimeout.mock.calls[0][0]();
    expect(analyticsDocument.head.appendChild).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      async: true,
      src: "https://www.googletagmanager.com/gtag/js?id=G-SD8QFQWFVQ",
    }));
  });

  it("honors a privacy lock enabled while waiting for window load", async () => {
    const { analyticsWindow, analyticsDocument, dispatchWindowLoad } = runAnalyticsBootstrap(
      await getAnalyticsScript(), "https://campus.syu.kr/more", "", false, "loading",
    );
    analyticsWindow[ANALYTICS_DISABLE_KEY] = true;
    dispatchWindowLoad();
    analyticsWindow.setTimeout.mock.calls[0][0]();

    expect(analyticsDocument.head.appendChild).not.toHaveBeenCalled();
  });

  it.each([
    "/more/meet/dummy-private-invite",
    "/en/more/meet/dummy-private-invite/",
    "/campus/roommates/verify/finish",
    "/en/campus/roommates/verify/finish",
  ])(
    "removes the previous sensitive path from a public document's referrer (%s)", async (pathname) => {
      const { analyticsWindow } = runAnalyticsBootstrap(
        await getAnalyticsScript(), "https://campus.syu.kr/more",
        `https://campus.syu.kr${pathname}?private=query#fragment`,
      );
      const commands = analyticsWindow.dataLayer?.map((args) => Array.from(args));
      expect(commands?.find(([command]) => command === "config")).toEqual([
        "config", "G-SD8QFQWFVQ",
        { page_location: "https://campus.syu.kr/more", page_referrer: "https://campus.syu.kr" },
      ]);
      expect(JSON.stringify(commands)).not.toContain(pathname);
    },
  );

  it("preserves the public queue, global gtag, and query/hash removal", async () => {
    const { analyticsWindow, analyticsDocument } = runAnalyticsBootstrap(
      await getAnalyticsScript(), "https://campus.syu.kr/more/meet",
      "https://example.test/public?private=query#fragment",
    );
    const commands = analyticsWindow.dataLayer?.map((args) => Array.from(args));
    expect(commands?.find(([command]) => command === "config")).toEqual([
      "config", "G-SD8QFQWFVQ",
      { page_location: "https://campus.syu.kr/more/meet", page_referrer: "https://example.test/public" },
    ]);
    analyticsWindow.gtag!("event", "public-event");
    expect(Array.from(analyticsWindow.dataLayer!.at(-1)!)).toEqual(["event", "public-event"]);
    expect(analyticsWindow.setTimeout).toHaveBeenCalledWith(expect.any(Function), 4000);

    const loadAnalytics = analyticsWindow.setTimeout.mock.calls[0][0];
    loadAnalytics();
    expect(analyticsDocument.head.appendChild).toHaveBeenCalledWith(expect.objectContaining({
      async: true,
      src: "https://www.googletagmanager.com/gtag/js?id=G-SD8QFQWFVQ",
    }));
    analyticsDocument.head.appendChild.mockClear();
    analyticsWindow[ANALYTICS_DISABLE_KEY] = true;
    loadAnalytics();
    expect(analyticsDocument.head.appendChild).not.toHaveBeenCalled();
  });
});
