import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { SearchResultSection } from "./SearchResultSection";
import { LocaleProvider } from "./LocaleProvider";

it("counts the three preview rows and groups schedules without duplicate descriptions", () => {
  const items = Array.from({ length: 8 }, (_, index) => ({
    id: String(index), title: `계절학기 ${index}`, description: `계절학기 ${index}`,
    startDate: "2027.01.07", endDate: "2027.01.12", category: "event" as const,
  }));
  render(<SearchResultSection searchQuery="학기" categorizedResults={{
    academicSchedule: { label: "학사일정", linkPath: "/academic/schedule", items },
  }} />);

  expect(screen.getByRole("heading", { level: 2, name: "학사일정 3건 미리보기" })).toBeVisible();
  const rows = screen.getAllByRole("link", { name: /^계절학기/ });
  expect(rows).toHaveLength(3);
  const list = rows[0].closest(".rounded-card");
  expect(list).toHaveClass("divide-y");
  for (const [index, row] of rows.entries()) {
    expect(list).toContainElement(row);
    expect(row).not.toHaveClass("border");
    expect(row).toHaveAttribute("data-search-result-id", `schedule:${index}`);
    expect(row).toHaveAttribute("href", `/academic/schedule?search=${encodeURIComponent("학기")}`);
    expect(row).toHaveTextContent("일정");
    expect(row.querySelector("h3")).toHaveClass("font-semibold");
    expect(row.querySelectorAll("mark")).toHaveLength(1);
    expect(row.querySelectorAll("p")).toHaveLength(1);
    expect(row.querySelector("p")).toHaveTextContent("2027.01.07 ~ 01.12");
  }
});

it("keeps English preview counts together and preserves distinct details and years", () => {
  render(<LocaleProvider locale="en"><SearchResultSection searchQuery="Winter" categorizedResults={{
    academicSchedule: {
      label: "Academic Schedule", linkPath: "/en/academic/schedule",
      items: [{ id: "winter", title: "Winter session", description: "Registration required", startDate: "2026.12.21", endDate: "2027.01.12", category: "event" }],
    },
  }} /></LocaleProvider>);
  expect(screen.getByText("1 shown")).toHaveClass("whitespace-nowrap");
  const row = screen.getByRole("link", { name: "Winter session" });
  expect(row).toHaveTextContent("Dec 21, 2026 - Jan 12, 2027");
  expect(row).toHaveTextContent("Registration required");
  expect(row).toHaveTextContent("Schedule");
});

it("groups contacts without losing direct calls or number selection", () => {
  const { pages } = getDictionary("ko");
  render(<SearchResultSection searchQuery="센터" categorizedResults={{
    phoneNumbers: {
      label: "연락처",
      linkPath: "/campus/phone",
      items: [
        { department: "지원센터", phone: "02-1234-0001" },
        { department: "교육센터", phone: "02-1234-0002", phoneNumbers: ["02-1234-0002", "02-1234-0003"] },
      ],
    },
  }} />);
  const link = screen.getByRole("link", { name: `지원센터 ${pages.phone.call}` });
  const picker = screen.getByRole("button", { name: `교육센터 ${pages.phone.call}` });
  expect(link).toHaveAttribute("href", "tel:0212340001");
  expect(link.closest(".rounded-card")).toContainElement(picker);
  for (const action of [link, picker]) {
    expect(action.querySelector("svg")).toBeInTheDocument();
    expect(action).toHaveTextContent(pages.phone.call);
  }
  fireEvent.click(picker);
  expect(screen.getByRole("link", { name: "02-1234-0003" })).toHaveAttribute("href", "tel:0212340003");
});

it("links even a short preview to the fully filtered list", () => {
  const dictionary = getDictionary("ko");
  render(
    <SearchResultSection
      searchQuery="scholarship"
      categorizedResults={{
        academicAnnouncement: {
          label: "Academic",
          linkPath: "/academic/announcements",
          items: [{
            id: "notice-1",
            title: "Scholarship application",
            author: "Office",
            date: "2026.09.28",
            category: "academic",
            content: "",
            views: 0,
            isImportant: false,
          }],
        },
        phoneNumbers: {
          label: "Contacts",
          linkPath: "/campus/phone",
          items: [],
        },
      }}
    />,
  );

  expect(screen.getByRole("heading", { level: 2, name: `Academic 1${dictionary.search.previewLabel}` })).toBeInTheDocument();
  const preview = screen.getByRole("link", { name: `${dictionary.search.viewAll} →` });
  const other = screen.getByRole("link", { name: `Contacts ${dictionary.search.viewAll} →` });
  expect(preview).toHaveAttribute("href", "/academic/announcements?search=scholarship");
  expect(other).toHaveAttribute("href", "/campus/phone?search=scholarship");
  for (const link of [preview, other]) {
    expect(link).toHaveClass("ui-button", "ui-button-ghost");
  }
});
