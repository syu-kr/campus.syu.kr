import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { SearchResultSection } from "./SearchResultSection";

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

  expect(screen.getByRole("heading", { level: 2, name: `Academic 1 ${dictionary.search.previewLabel}` })).toBeInTheDocument();
  const preview = screen.getByRole("link", { name: `${dictionary.search.viewAll} →` });
  const other = screen.getByRole("link", { name: `Contacts ${dictionary.search.viewAll} →` });
  expect(preview).toHaveAttribute("href", "/academic/announcements?search=scholarship");
  expect(other).toHaveAttribute("href", "/campus/phone?search=scholarship");
  for (const link of [preview, other]) {
    expect(link).toHaveClass("ui-button", "ui-button-ghost");
  }
});
