"use client";

import { usePathname } from "next/navigation";

import {
  LOCALE_COOKIE_NAME,
  LOCALES,
  isLocale,
  localeLabels,
  localizePath,
  type Locale,
} from "@/lib/i18n/routing";
import { useDictionary, useLocale } from "@/app/components/LocaleProvider";
import { M3Select } from "@/app/components/M3Select";
import "./locale-selector.css";

const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function LanguageSelector() {
  const pathname = usePathname() || "/";
  const locale = useLocale();
  const dictionary = useDictionary();

  const handleChange = (nextLocale: Locale) => {
    if (nextLocale === locale) return;

    const destination = new URL(window.location.origin);
    destination.pathname = localizePath(pathname, nextLocale);
    // Tab and stop changes can reach browser history before the router rerenders.
    destination.search = window.location.search;
    destination.hash = window.location.hash;

    document.cookie = [
      `${LOCALE_COOKIE_NAME}=${nextLocale}`,
      "path=/",
      `max-age=${LOCALE_COOKIE_MAX_AGE}`,
      "SameSite=Lax",
    ].join("; ");

    // shortcut: reloading the root locale clears client drafts; replace only after safe RSC switching is verified.
    window.location.assign(destination.href);
  };

  return (
    <div className="m3-locale-selector flex flex-col gap-1 text-xs text-neutral-600 sm:text-sm">
      <label id="footer-locale-label" htmlFor="footer-locale" className="font-medium text-neutral-700">
        {dictionary.footer.countrySetting}
      </label>
      <M3Select
        id="footer-locale"
        variant="tonal"
        leadingIcon={
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" focusable="false">
            <circle cx="12" cy="12" r="9" />
            <ellipse cx="12" cy="12" rx="4" ry="9" />
            <path d="M3 12h18" />
          </svg>
        }
        value={locale}
        onValueChange={(value) => { if (isLocale(value)) handleChange(value); }}
        options={LOCALES.map((value) => ({ value, label: localeLabels[value] }))}
      />
    </div>
  );
}
