import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getRoommateText } from "@/lib/i18n/roommates";
import RoommateList from "./RoommateList";
import { postTitle, RoommateHeading } from "./RoommateShared";

vi.mock("next/navigation", () => ({ usePathname: () => window.location.pathname, useSearchParams: () => new URLSearchParams(window.location.search) }));
vi.mock("@tanstack/react-query", () => ({ useInfiniteQuery: () => ({
  isPending: false, error: null, hasNextPage: false,
  data: { pages: [{ items: [{ id: "sample", dorm: "eden", roomSize: 3, roommatesNeeded: 1, nickname: "student", status: "recruiting", stayStart: "2026-10-01", stayEnd: "2026-12-31", recruitUntil: "2099-12-31", habits: { bedtime: "before22", wakeTime: "6to8", cleaning: "regular", calls: "outside", smoking: "nonsmoker" } }] }] },
}) }));

it.each([
  ["/campus/roommates", "모집 목록", "page"],
  ["/en/campus/roommates/sample", "모집 목록", "location"],
  ["/campus/roommates/me", "내 글 관리", "page"],
  ["/campus/roommates/new", "모집글 작성", "page"],
])("marks the current roommate menu on %s", (path, label, current) => {
  window.history.replaceState(null, "", path);
  render(<RoommateHeading>{null}</RoommateHeading>);
  const active = screen.getByRole("link", { name: label });
  expect(active).toHaveAttribute("aria-current", current);
  expect(screen.getAllByRole("link").filter(link => link.hasAttribute("aria-current"))).toEqual([active]);
});

describe("roommate list filters and cards", () => {
  it("initializes the form from the URL, updates history and clears an old cursor on apply/reset", () => {
    window.history.replaceState(null, "", "/en/campus/roommates?dorm=eden&roomSize=3&cursor=old-page");
    const view = render(<RoommateList />);
    expect(screen.getByLabelText("기숙사")).toHaveValue("eden"); expect(screen.getByLabelText("인실")).toHaveValue("3");
    fireEvent.change(screen.getByLabelText("기숙사"), { target: { value: "sion" } });
    fireEvent.click(screen.getByRole("button", { name: "필터 적용" }));
    expect(window.location.pathname).toBe("/en/campus/roommates"); expect(new URLSearchParams(window.location.search).get("dorm")).toBe("sion"); expect(window.location.search).not.toContain("cursor");
    view.rerender(<RoommateList />);
    fireEvent.click(screen.getByRole("button", { name: "초기화" })); expect(window.location.search).toBe("");
    // Next's URL hooks update on history navigation; rerender supplies the restored URL in this hook mock.
    window.history.replaceState(null, "", "/en/campus/roommates?dorm=eden&roomSize=3"); view.rerender(<RoommateList />);
    expect(screen.getByLabelText("기숙사")).toHaveValue("eden"); expect(screen.getByLabelText("인실")).toHaveValue("3");
  });
  it.each(["ko", "en"] as const)("extends the one title link across the %s card and keeps its localized route", locale => {
    const path = locale === "en" ? "/en/campus/roommates" : "/campus/roommates";
    window.history.replaceState(null, "", path);
    render(<LocaleProvider locale={locale}><RoommateList /></LocaleProvider>);
    const card = screen.getByRole("article");
    const link = within(card).getByRole("link");
    expect(within(card).getByText(getRoommateText(locale).statuses.recruiting)).toHaveClass("bg-primary-50", "text-sm", "inline-flex");
    const room = locale === "en" ? "3-person room" : "3인실";
    const text = getRoommateText(locale);
    expect(within(screen.getByLabelText(text.roomSize)).getByText(room)).toHaveValue("3");
    expect(link).toHaveAccessibleName(locale === "en" ? "Eden, 3-person room · seeking 1 roommate" : "에덴관 3인실 룸메이트 1명 구해요");
    expect(postTitle({ dorm: "eden", roomSize: 3, roommatesNeeded: 2 }, text))
      .toBe(locale === "en" ? "Eden, 3-person room · seeking 2 roommates" : "에덴관 3인실 룸메이트 2명 구해요");
    expect(within(card).getByRole("heading", { level: 2 })).toContainElement(link);
    expect(link).toHaveAttribute("href", `${path}/sample`);
    expect(card).toHaveClass("relative");
    expect(link).toHaveClass("after:absolute", "after:inset-0", "focus-visible:after:outline");
  });
  it("shows at most four readable living-habit tags on a card", () => {
    window.history.replaceState(null, "", "/campus/roommates"); render(<RoommateList />);
    const tags = within(screen.getByRole("list", { name: "생활습관" })).getAllByRole("listitem");
    expect(tags).toHaveLength(4); expect(tags[0]).toHaveTextContent("취침: 22시 이전"); expect(tags[3]).toHaveTextContent("실내 통화: 밖에서");
  });
});
