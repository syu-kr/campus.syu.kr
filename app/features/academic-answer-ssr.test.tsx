import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { act, render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { ClientLocaleProvider } from "@/app/components/LocaleContext";
import { getDictionary } from "@/lib/i18n";
import { bundledGraduationReference } from "@/lib/graduation";
import type { PhoneNumber } from "@/types";
import GraduationPage from "@/app/academic/graduation/page";
import { PhonePage } from "./phone/PhonePage";
import { fetchPhoneNumbers } from "@/lib/api";

const request = vi.hoisted(() => ({ phones: [] as PhoneNumber[] }));
vi.mock("next/navigation", () => ({ usePathname: () => "/campus/phone", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/lib/server/home-data", () => ({ getHomePhoneNumbers: async () => request.phones }));
vi.mock("@/lib/server/graduation-data", async importOriginal => ({ ...await importOriginal<object>(), readGraduationReference: async () => bundledGraduationReference }));
vi.mock("@/lib/api", async importOriginal => ({ ...await importOriginal<object>(), fetchPhoneNumbers: vi.fn() }));

function renderPage(page: React.ReactNode, locale: "ko" | "en") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const html = renderToStaticMarkup(<ClientLocaleProvider locale={locale} dictionary={getDictionary(locale)}><QueryClientProvider client={client}>{page}</QueryClientProvider></ClientLocaleProvider>);
  client.clear();
  return new DOMParser().parseFromString(html, "text/html");
}

it.each(["ko", "en"] as const)("renders graduation sources and verification details without a FAQ in %s", async locale => {
  const text = getDictionary(locale).pages.graduation;
  const { sourceTitle, lastVerifiedAt } = bundledGraduationReference.requirements.metadata;
  const document = renderPage(await GraduationPage(), locale);
  const disclosure = document.querySelector(".m3-graduation-source-notice")!;
  expect(disclosure.hasAttribute("open")).toBe(false);
  expect(disclosure.querySelector("summary")?.textContent).toBe(text.sourceGuidanceLabel);
  expect(disclosure.querySelector("p")?.textContent).toContain(sourceTitle);
  expect(disclosure.querySelector("button")?.textContent).toBe(text.contactWrongInfo);
  expect(document.querySelector("header")?.textContent).toContain(lastVerifiedAt);
  expect(document.querySelector("header")?.textContent).toContain("SU-WINGs");
  expect(document.querySelector("#graduation-answer-schema")).toBeNull();
  expect(document.querySelectorAll("h1")).toHaveLength(1);
});

it.each(["ko", "en"] as const)("puts search after the phone title and offers a directory link only for empty results in %s", async locale => {
  const text = getDictionary(locale).pages.phone;
  for (const phones of [
    [{ department: "교무처 학사지원팀", phone: "02-3399-3153", description: "졸업·학적·수업·증명서" }],
    [],
  ]) {
    request.phones = phones;
    const document = renderPage(await PhonePage(), locale);
    const title = document.querySelector("h1")!;
    expect(title.textContent).toBe(text.title);
    const search = title.nextElementSibling;
    expect(search?.getAttribute("role")).toBe("search");
    expect(search?.querySelector("input")?.placeholder).toBe(text.placeholder);
    const directoryLink = document.querySelector('a[href="https://www.syu.ac.kr/about-sahmyook/college-guide/phone-number/"]');
    if (phones.length) expect(directoryLink).toBeNull();
    else expect(directoryLink?.textContent).toBe(text.directoryLink);
    expect(document.querySelector("#campus-phone-answer-schema")).toBeNull();
  }
});

it("hydrates the phone directory and updates the listed number and call link after a refetch", async () => {
  request.phones = [{ department: "교무처 학사지원팀", phone: "02-3399-3153", description: "졸업·학적·수업·증명서" }];
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const page = await PhonePage();
  const ui = <ClientLocaleProvider locale="ko" dictionary={getDictionary("ko")}><QueryClientProvider client={client}>{page}</QueryClientProvider></ClientLocaleProvider>;
  const container = document.createElement("div");
  container.innerHTML = renderToString(ui);
  document.body.append(container);
  const onRecoverableError = vi.fn();
  const view = render(ui, { container, hydrate: true, onRecoverableError });
  const callLink = () => container.querySelector('a[href^="tel:"]')?.getAttribute("href");
  expect(container.textContent).toContain("02-3399-3153");
  expect(callLink()).toBe("tel:0233993153");

  vi.mocked(fetchPhoneNumbers).mockResolvedValue([{ ...request.phones[0], phone: "02-3399-3154" }]);
  await act(async () => { await client.invalidateQueries({ queryKey: ["phone-numbers"] }); });
  await waitFor(() => expect(container.textContent).toContain("02-3399-3154"));
  expect(container.textContent).not.toContain("02-3399-3153");
  expect(callLink()).toBe("tel:0233993154");
  expect(onRecoverableError).not.toHaveBeenCalled();
  view.unmount();
  client.clear();
});
