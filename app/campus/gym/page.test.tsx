import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getDictionary } from "@/lib/i18n";
import GymPage from "./page";

it.each(["ko", "en"] as const)("groups gym facilities and links each contact label to its number (%s)", locale => {
  const text = getDictionary(locale).pages.gym;
  render(<LocaleProvider locale={locale}><GymPage /></LocaleProvider>);
  expect(screen.getByRole("heading", { name: text.noticeTitle, level: 2 })).toBeVisible();
  expect(screen.getByText(text.notice)).toBeVisible();
  for (const section of ["firstFloor", "secondFloor", "outdoor"] as const) {
    const list = screen.getByRole("list", { name: text.sections[section] });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(text[section].length);
    text[section].forEach((facility, index) => {
      expect(within(items[index]).getByRole("heading", { name: facility.name, level: 3 })).toBeVisible();
      expect(items[index]).toHaveTextContent(facility.description);
      expect(items[index]).toHaveTextContent(facility.specs);
    });
  }
  for (const { title, phone } of text.contactInfo) {
    const link = screen.getByRole("link", { name: `${title} ${phone}` });
    expect(link).toHaveAttribute("href", `tel:${phone.replace(/-/g, "")}`);
    expect(link).toHaveClass("min-h-12", "w-full", "justify-between");
  }
});
