import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getDictionary, type Locale } from "@/lib/i18n";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import MorePage from "./page";

const request = vi.hoisted(() => ({ locale: "ko" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-syu-locale": request.locale }) }));
afterEach(() => { localStorage.clear(); vi.unstubAllGlobals(); });

it.each(["ko", "en"] as Locale[])("opens installation help from More after hiding the home card (%s)", async (locale) => {
  request.locale = locale;
  localStorage.setItem("syu-campus:pwa-install-dismissed", "true");
  render(<LocaleProvider locale={locale}>{await MorePage()}</LocaleProvider>);
  const text = getDictionary(locale).home;
  fireEvent.click(screen.getByRole("button", { name: text.pwaHelpAction }));
  const dialog = await screen.findByRole("dialog", { name: text.pwaAction });
  expect(dialog).toHaveTextContent(text.pwaInstallHelp);
  expect(within(dialog).getByRole("link", { name: text.pwaInstallGuide })).toBeInTheDocument();
  expect(within(dialog).queryByRole("button", { name: text.pwaCopyAddress })).not.toBeInTheDocument();
});

it("includes external browser actions in More help when opened inside an in-app browser", async () => {
  request.locale = "ko";
  vi.stubGlobal("navigator", {
    userAgent: "Mozilla/5.0 (Linux; Android 16; K; wv) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36",
  });
  render(<LocaleProvider locale="ko">{await MorePage()}</LocaleProvider>);
  const text = getDictionary("ko").home;
  fireEvent.click(screen.getByRole("button", { name: text.pwaHelpAction }));
  const dialog = await screen.findByRole("dialog", { name: text.pwaAction });
  expect(await within(dialog).findByRole("link", { name: text.pwaOpenChrome })).toBeInTheDocument();
  expect(within(dialog).getByRole("button", { name: text.pwaCopyAddress })).toBeInTheDocument();
});
