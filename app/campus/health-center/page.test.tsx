import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getDictionary } from "@/lib/i18n";
import HealthCenterPage from "./page";

it.each(["ko", "en"] as const)("links the phone label and number together and retains emergency guidance (%s)", locale => {
  const text = getDictionary(locale).pages.healthCenter;
  render(<LocaleProvider locale={locale}><HealthCenterPage /></LocaleProvider>);
  const phone = screen.getByRole("link", { name: `${text.phone} 02-3399-3182` });
  expect(phone).toHaveAttribute("href", "tel:0233993182");
  expect(phone).toHaveClass("min-h-12");
  expect(screen.getByRole("heading", { name: text.emergencyTitle, level: 2 })).toBeVisible();
  expect(screen.getByText(text.emergencyNotice)).toBeVisible();
});
