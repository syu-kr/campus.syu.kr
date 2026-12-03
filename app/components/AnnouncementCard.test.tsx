import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import type { Announcement } from "@/types";
import { getDictionary } from "@/lib/i18n";
import { AnnouncementCard } from "./AnnouncementCard";
import { HomeNoticeCard } from "./HomeNoticeCard";
import { LocaleProvider } from "./LocaleProvider";
import { ClientLocaleProvider } from "./LocaleContext";

const announcement: Announcement = {
  id: "notice/123",
  title: "학사 테스트 공지",
  content: "확인할 내용",
  category: "academic",
  date: "2026-10-14",
  author: "학사지원팀",
  views: 0,
  isImportant: false,
  url: "https://www.syu.ac.kr/notice/123",
};

const summarizedAnnouncement: Announcement = {
  ...announcement,
  aiSummary: {
    summary: "테스트 요약 내용",
    target: "전체 재학생",
    deadline: "2026-10-31",
    requiredAction: "신청서 제출",
    keywords: ["신청"],
    importance: "normal",
    confidence: "high",
    generatedAt: "2026-10-14T00:00:00Z",
    sourceHash: "test",
  },
};

it("uses the category label from the current provider", () => {
  const dictionary = getDictionary("en");
  render(
    <ClientLocaleProvider locale="ko" dictionary={dictionary}>
      <AnnouncementCard announcement={announcement} />
    </ClientLocaleProvider>,
  );
  expect(screen.getByText(dictionary.categories.academic)).toBeInTheDocument();
});

it("keeps the original notice as the only link when no AI summary is available", () => {
  const dictionary = getDictionary("ko");
  const { container } = render(<AnnouncementCard announcement={announcement} href={announcement.url} external />);
  const original = screen.getByRole("link", { name: `${announcement.title} ${dictionary.labels.notice}` });

  expect(original).toHaveAttribute("href", announcement.url);
  expect(original).toHaveAttribute("target", "_blank");
  expect(original).toHaveAttribute("rel", "noopener noreferrer");
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(container.querySelector("a a")).toBeNull();
  original.focus();
  expect(original).toHaveFocus();
});

it("opens the school original directly from UISP list and home cards", () => {
  const uispNotice: Announcement = {
    ...announcement,
    id: "uisp-743",
    category: "uisp",
    url: "http://uisp-fixture.invalid/bbs/board.php?bo_table=notice&wr_id=743",
  };
  const source = "https://uisp.syu.ac.kr/bbs/board.php?bo_table=notice&wr_id=743";
  const { rerender } = render(<AnnouncementCard announcement={uispNotice} href={uispNotice.url} external />);
  expect(screen.getByRole("link")).toHaveAttribute("href", source);
  expect(screen.getByRole("link")).toHaveAttribute("target", "_blank");
  expect(screen.getByRole("link")).toHaveAttribute("rel", "noopener noreferrer");

  rerender(
    <LocaleProvider locale="en">
      <HomeNoticeCard notice={{ type: "announcement", data: uispNotice }} />
    </LocaleProvider>,
  );
  expect(screen.getByRole("link")).toHaveAttribute("href", source);
  expect(screen.getByRole("link")).toHaveAttribute("target", "_blank");

  rerender(
    <LocaleProvider locale="en">
      <AnnouncementCard announcement={{ ...uispNotice, id: "uisp-legacy" }} href={uispNotice.url} external />
    </LocaleProvider>,
  );
  expect(screen.getByRole("link")).toHaveAttribute("href", "/en/announcements/uisp/uisp-legacy");
  expect(screen.getByRole("link")).not.toHaveAttribute("target");
});

it("shows summary, deadline and action inline while preserving the original notice link", () => {
  const dictionary = getDictionary("ko"), labels = dictionary.labels.aiSummaryDetails;
  const { container } = render(<AnnouncementCard announcement={summarizedAnnouncement} href={announcement.url} external />);
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.getByRole("link")).toHaveAttribute("href", announcement.url);
  expect(screen.getByText("테스트 요약 내용")).toBeVisible();
  expect(screen.getByText("2026-10-31")).toBeVisible();
  expect(screen.getByText("신청서 제출")).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  const details = container.querySelector("details")!;
  const summary = details.querySelector("summary")!;
  expect(summary).toHaveTextContent(labels.more);
  expect(summary).toHaveClass("m3-disclosure-trigger");
  expect(details).not.toHaveAttribute("open");
  summary.focus();
  expect(summary).toHaveFocus();
  fireEvent.click(summary);
  expect(details).toHaveAttribute("open");
  expect(screen.getByText("전체 재학생")).toBeVisible();
  expect(screen.getByText("신청")).toBeVisible();
  expect(screen.getByText(labels.confidence.high)).toBeVisible();
  expect(screen.getByText(dictionary.pages.announcements.sourceNotice)).toBeVisible();
  expect(container.querySelector("a a")).toBeNull();
});

it("preserves the English inline viewer on home announcement previews", () => {
  const labels = getDictionary("en").labels.aiSummaryDetails;
  render(<LocaleProvider locale="en"><HomeNoticeCard notice={{ type: "announcement", data: summarizedAnnouncement }} /></LocaleProvider>);
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.getByText("신청서 제출")).not.toBeVisible();
  fireEvent.click(screen.getByText(labels.previewMore));
  expect(screen.getByText("신청서 제출")).toBeVisible();
  expect(screen.getByText(labels.previewMore)).toHaveClass("m3-disclosure-trigger");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
