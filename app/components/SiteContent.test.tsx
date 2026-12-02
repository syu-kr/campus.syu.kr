import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SiteContent } from "./SiteContent";
import { getDictionary } from "@/lib/i18n";
import { SEARCH_RETURN_STORAGE_KEY } from "@/lib/search-return-bootstrap";

const route = vi.hoisted(() => ({ pathname: "/academic/timetable", query: "", push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useSearchParams: () => new URLSearchParams(route.query),
  useRouter: () => ({ push: route.push }),
}));
const context = {
  url: "/?search=time",
  result: "/academic/schedule?search=time",
  scrollY: 240,
  resultId: "schedule:registration",
};
beforeEach(() => {
  route.pathname = "/academic/schedule"; route.query = "search=time"; route.push.mockReset();
  window.history.replaceState(null, "", context.result);
  sessionStorage.setItem(SEARCH_RETURN_STORAGE_KEY, JSON.stringify(context));
});
afterEach(() => { sessionStorage.clear(); vi.restoreAllMocks(); });

function visit(path: string) {
  const url = new URL(path, location.origin);
  route.pathname = url.pathname;
  route.query = url.search;
  window.history.replaceState(null, "", url);
}

function SearchResults({ loading = false, missing = false }: { loading?: boolean; missing?: boolean }) {
  return (
    <div data-search-return-results={loading ? "loading" : "ready"}>
      <form role="search"><input aria-label="통합 검색" /></form>
      {!loading && <>
        <a data-search-result-id="category:academicSchedule" href={context.result}>학사일정 전체보기</a>
        {!missing && <a data-search-result-id={context.resultId} href={context.result}>예비수강신청</a>}
      </>}
    </div>
  );
}

it("places contextual search return after the content and preserves its original destination", async () => {
  render(<SiteContent initialPathname={route.pathname}><h1>학사일정</h1></SiteContent>);
  expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  expect(screen.getByRole("main")).toHaveAttribute("tabindex", "-1");
  const link = await screen.findByRole("link", { name: getDictionary("ko").m3.searchReturn });
  expect(screen.getByRole("heading").compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(link);
  expect(route.push).toHaveBeenCalledExactlyOnceWith(context.url, { scroll: false });
  expect(JSON.parse(sessionStorage.getItem(SEARCH_RETURN_STORAGE_KEY)!)).toEqual(context);
});

it.each([
  ["schedule:registration", "예비수강신청"],
  ["category:academicSchedule", "학사일정 전체보기"],
])("restores result %s after data arrives even when another link shares its URL", async (resultId, label) => {
  sessionStorage.setItem(SEARCH_RETURN_STORAGE_KEY, JSON.stringify({ ...context, resultId }));
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const { rerender } = render(<SiteContent initialPathname={route.pathname}><h1>학사일정</h1></SiteContent>);
  await screen.findByRole("link", { name: getDictionary("ko").m3.searchReturn });
  visit(context.url);
  rerender(<SiteContent initialPathname="/"><SearchResults loading /></SiteContent>);
  await waitFor(() => expect(document.body).toHaveFocus());
  rerender(<SiteContent initialPathname="/"><SearchResults /></SiteContent>);
  await waitFor(() => expect(screen.getByRole("link", { name: label })).toHaveFocus());
  expect(scroll).toHaveBeenLastCalledWith({ top: context.scrollY, behavior: "instant" });
  expect(screen.queryByRole("link", { name: getDictionary("ko").m3.searchReturn })).not.toBeInTheDocument();
});

it.each([
  [undefined, false],
  ["schedule:registration", true],
])("focuses the search input when a previous result with ID %s is ambiguous or missing", async (resultId, missing) => {
  sessionStorage.setItem(SEARCH_RETURN_STORAGE_KEY, JSON.stringify({ ...context, resultId }));
  visit(context.url);
  render(<SiteContent initialPathname="/"><SearchResults missing={missing} /></SiteContent>);
  await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
});

it("leaves user focus alone when the search results are still loading", async () => {
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  visit(context.url);
  const { rerender } = render(<SiteContent initialPathname="/"><SearchResults loading /></SiteContent>);
  screen.getByRole("textbox").focus();
  rerender(<SiteContent initialPathname="/"><SearchResults /></SiteContent>);
  expect(screen.getByRole("textbox")).toHaveFocus();
  expect(scroll).not.toHaveBeenCalled();
});

it("clears the stale return context on an unrelated path or query", async () => {
  visit("/academic/schedule?search=other");
  render(<SiteContent initialPathname={route.pathname}>{null}</SiteContent>);
  await waitFor(() => expect(sessionStorage.getItem(SEARCH_RETURN_STORAGE_KEY)).toBeNull());
  expect(screen.queryByRole("link", { name: getDictionary("ko").m3.searchReturn })).not.toBeInTheDocument();
});
