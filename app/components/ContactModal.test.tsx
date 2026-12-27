import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { ContactModal } from "./ContactModal";
import { LocaleProvider } from "./LocaleProvider";

afterEach(() => window.history.replaceState(null, "", "/"));

it.each(["ko", "en"] as const)("refreshes the safe page context without clearing the draft (%s)", (locale) => {
  const prefix = locale === "en" ? "/en" : "";
  const text = getDictionary(locale);
  const { pageUrlLabel, optional } = text.pages.contactForm;
  const pageLabel = `${pageUrlLabel} ${optional}`;
  const view = (open: boolean) => <LocaleProvider locale={locale}>
    <ContactModal isOpen={open} onClose={() => {}} />
  </LocaleProvider>;

  window.history.replaceState(null, "", prefix + "/academic/timetable?share=example-private-id#workspace");
  const { rerender } = render(view(true));
  expect(screen.getByRole("textbox", { name: pageLabel })).toHaveAccessibleName(pageLabel);
  expect(screen.getByLabelText(pageLabel)).toHaveValue(window.location.origin + prefix + "/academic/timetable");
  const privacyLink = screen.getByRole("link", { name: text.footer.privacy });
  expect(privacyLink).toHaveAttribute("href", prefix + "/privacy");
  expect(privacyLink).toHaveAttribute("target", "_blank");
  expect(privacyLink).toHaveClass("min-h-12", "underline");
  fireEvent.change(screen.getByLabelText(text.pages.contactForm.titleLabel), { target: { value: "Draft title" } });

  rerender(view(false));
  window.history.replaceState(null, "", prefix + "/more/meet/example-private-room");
  rerender(view(true));
  expect(screen.getByLabelText(pageLabel)).toHaveValue("");
  expect(screen.getByLabelText(text.pages.contactForm.titleLabel)).toHaveValue("Draft title");

  rerender(view(false));
  window.history.replaceState(null, "", prefix + "/campus/bus-info?stop=sample");
  rerender(view(true));
  expect(screen.getByLabelText(pageLabel)).toHaveValue(window.location.origin + prefix + "/campus/bus-info");
});
