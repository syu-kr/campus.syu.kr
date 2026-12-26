import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { getDictionary, type Locale } from "@/lib/i18n";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import MorePage from "./page";

const request = vi.hoisted(() => ({ locale: "ko" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-syu-locale": request.locale }) }));

it.each(["ko", "en"] as Locale[])("shows only the three localized More menus (%s)", async (locale) => {
  request.locale = locale;
  render(<LocaleProvider locale={locale}>{await MorePage()}</LocaleProvider>);

  const { title, menus } = getDictionary(locale).more;
  const prefix = locale === "en" ? "/en" : "";
  expect(screen.getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
    title, menus.serviceTitle, menus.meetTitle, menus.privacyTitle,
  ]);
  expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
    prefix + "/service/notices", prefix + "/more/meet", prefix + "/more/privacy",
  ]);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
