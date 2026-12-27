import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchCampusTips, fetchPhoneNumbers } from "@/lib/api";
import { getDictionary } from "@/lib/i18n";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import PhonePageClient from "./phone/PhonePageClient";
import CampusTipsPageClient from "./campus-tips/CampusTipsPageClient";

vi.mock("@/lib/api", () => ({ fetchCampusTips: vi.fn(), fetchPhoneNumbers: vi.fn() }));
vi.mock("@/lib/use-url-search", () => ({ useUrlSearch: () => ["", vi.fn()] }));
vi.mock("next/navigation", () => ({ usePathname: () => "/campus/campus-tips", useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const dictionary = getDictionary("ko");
let client: QueryClient;

beforeEach(() => {
  vi.mocked(fetchPhoneNumbers).mockReset();
  vi.mocked(fetchCampusTips).mockReset();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => client.clear());

describe("directory result counts", () => {
  it.each([0, 1, 2, 11])("renders the count, range and a single page status for %i contacts", (count) => {
    const contacts = Array.from({ length: count }, (_, i) => ({ department: `Dept ${i}`, phone: "02-3399-0000" }));
    const view = render(
      <LocaleProvider locale="en"><QueryClientProvider client={client}>
        <PhonePageClient initialPhoneNumbers={contacts} />
      </QueryClientProvider></LocaleProvider>,
    );
    expect(view.container).toHaveTextContent(`${count} ${count === 1 ? "item" : "items"} found`);
    if (count < 2) expect(view.container).not.toHaveTextContent("shown");
    if (count === 0) expect(screen.getByRole("link", { name: getDictionary("en").pages.phone.directoryLink })).toHaveClass("min-h-12");
    if (count === 11) {
      expect(view.container).toHaveTextContent("1 ~ 10 shown");
      expect(screen.getAllByText(/1 \/ 2/)).toHaveLength(1);
    }
  });
});

describe("directory and tips failure states", () => {
  it("preserves the cached directory after a failed refresh and retries", async () => {
    vi.mocked(fetchPhoneNumbers).mockRejectedValueOnce(new Error("offline"));
    render(
      <QueryClientProvider client={client}>
        <PhonePageClient initialPhoneNumbers={[{ department: "기존 부서", phone: "02-3399-0000" }]} />
      </QueryClientProvider>,
    );
    await act(async () => { await client.invalidateQueries({ queryKey: ["phone-numbers"] }); });

    expect(await screen.findByRole("alert")).toHaveTextContent(dictionary.home.dashboard.loadFailedMessage);
    expect(screen.getByRole("heading", { name: "기존 부서" })).toBeInTheDocument();
    expect(screen.queryByText(dictionary.pages.phone.empty)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: dictionary.home.dashboard.retry })).toHaveClass("ui-button-secondary");

    vi.mocked(fetchPhoneNumbers).mockResolvedValue([{ department: "갱신된 부서", phone: "02-3399-1111" }]);
    fireEvent.click(screen.getByRole("button", { name: dictionary.home.dashboard.retry }));
    expect(await screen.findByRole("heading", { name: "갱신된 부서" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("shows initial tips failure as an error instead of empty search and recovers on retry", async () => {
    vi.mocked(fetchCampusTips).mockRejectedValueOnce(new Error("offline"));
    render(
      <QueryClientProvider client={client}>
        <CampusTipsPageClient />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(dictionary.pages.campusTips.emptyMessage)).not.toBeInTheDocument();

    vi.mocked(fetchCampusTips).mockResolvedValue([{
      id: "official-library",
      title: "도서관 이용 안내",
      category: "school",
      url: "https://lib.syu.ac.kr/",
      tags: [],
      sourceType: "official",
      isExternal: true,
    }]);
    fireEvent.click(screen.getByRole("button", { name: dictionary.home.dashboard.retry }));
    expect(await screen.findByRole("heading", { name: "도서관 이용 안내" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });
});
