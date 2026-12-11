import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RootLayout, { generateMetadata } from "./layout";
import type { CampusAnalyticsOptions } from "@/lib/campus-analytics";

const request = vi.hoisted(() => ({ pathname: "/", locale: "ko" }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-syu-pathname": request.pathname, "x-syu-locale": request.locale }),
}));
const analytics = vi.hoisted(() => vi.fn<(options: CampusAnalyticsOptions) => null>(() => null));
vi.mock("./components/CampusAnalytics", () => ({ CampusAnalytics: analytics }));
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

beforeEach(() => {
  request.pathname = "/";
  request.locale = "ko";
  analytics.mockClear();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("GA4_MANUAL_MEASUREMENT", "");
  vi.stubEnv("GA4_WEB_VITALS", "");
  vi.stubEnv("GA4_APPROVED_CAMPAIGNS", "");
});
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

  it("preserves verification settings on a private route", async () => {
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

describe("Site analytics flags", () => {
  it("binds only the default legacy mode when flags are off", async () => {
    await renderDocument();
    expect(analytics).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      manual: false, webVitals: false, campaigns: [],
    }), undefined);
  });

  it("passes explicit manual measurement flags, the approved campaigns, and the Vercel revision", async () => {
    vi.stubEnv("GA4_MANUAL_MEASUREMENT", "true");
    vi.stubEnv("GA4_WEB_VITALS", "true");
    vi.stubEnv("GA4_APPROVED_CAMPAIGNS", '[{"source":"club","medium":"qr","name":"welcome"}]');
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "049ce5b8");
    await renderDocument();
    expect(analytics).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      manual: true, webVitals: true, deploymentRevision: "049ce5b8",
      campaigns: [{ source: "club", medium: "qr", name: "welcome" }],
    }), undefined);
  });

  it("omits analytics initialization from local development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    await renderDocument();
    expect(analytics).not.toHaveBeenCalled();
  });
});
