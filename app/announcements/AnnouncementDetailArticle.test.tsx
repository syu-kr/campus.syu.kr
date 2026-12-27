import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useContentTranslation } from "@/app/components/ContentTranslation";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { announcementTranslationFields, splitPublicContentText } from "@/lib/content-translation";
import { getDictionary } from "@/lib/i18n";
import type { Announcement } from "@/types";
import { AnnouncementDetailArticle } from "./AnnouncementDetailArticle";
import { getAnnouncementArticleData } from "./announcement-article-data";

vi.mock("@/app/components/ContentTranslation", () => ({
  useContentTranslation: vi.fn(() => ({ lang: "ko", text: (_key: string, fallback: string) => fallback })),
}));

const announcement: Announcement = {
  id: "uisp-744",
  title: "프로그램 안내",
  content: "",
  category: "uisp",
  date: "2026.11.06",
  author: "대학혁신지원사업단",
  isImportant: false,
  url: "https://example.invalid/legacy-source",
};

it("keeps original text, translations and visible AI fields while omitting ingestion and model metadata", () => {
  const source = {
    ...announcement, category: "academic" as const, id: "academic-1", views: 0, isPinned: true, no: 123,
    content: "장학금 🎓\n".repeat(800), extraInternalField: "server-only",
    aiSummary: {
      summary: "신청 요약", target: "재학생", deadline: "오늘", requiredAction: "신청서 제출",
      keywords: ["장학", "교육"], importance: "high" as const,
      confidence: "high" as const, generatedAt: "2026-10-05", model: "unused", sourceHash: "unused",
    },
  };
  const data = getAnnouncementArticleData(source);
  expect(data).not.toHaveProperty("no");
  expect(data).not.toHaveProperty("extraInternalField");
  expect(data).toMatchObject({
    views: 0, isPinned: true, url: source.url, isImportant: false, date: source.date, author: source.author,
  });
  expect(data.aiSummary).toEqual({
    summary: "신청 요약", target: "재학생", deadline: "오늘", requiredAction: "신청서 제출",
    keywords: ["장학", "교육"], importance: "high",
  });
  const { container } = render(
    <LocaleProvider locale="en"><AnnouncementDetailArticle announcement={data} locale="en" /></LocaleProvider>,
  );
  expect(container.querySelector(".whitespace-pre-wrap")?.textContent).toBe(source.content);
  expect(screen.getByText("신청 요약")).toBeVisible();
  const keywords = screen.getByRole("list", { name: getDictionary("en").labels.aiSummaryDetails.fields.keywords });
  expect(Array.from(keywords.children, item => item.textContent)).toEqual(["장학", "교육"]);
  expect(keywords.querySelector("a,button")).toBeNull();
  expect(screen.getByRole("heading", { name: getDictionary("en").pages.announcements.aiInsightTitle })).toBeVisible();
  expect(screen.queryByText(getDictionary("en").labels.aiSummary)).not.toBeInTheDocument();
  expect(screen.getByRole("link")).toHaveAttribute("href", source.url);
  const parts = splitPublicContentText(source.content);
  expect(parts.length).toBeGreaterThan(1);
  expect(useContentTranslation).toHaveBeenLastCalledWith(
    { kind: "announcement", id: source.id, category: source.category },
    { ...announcementTranslationFields(source), ...Object.fromEntries(parts.map((part, i) => [`contentParts.${i}`, part])) },
  );
});

it("omits a replacement UISP URL and never manufactures a missing AI summary", () => {
  const data = getAnnouncementArticleData(announcement);
  expect(data).not.toHaveProperty("url");
  expect(data).not.toHaveProperty("aiSummary");
  render(<AnnouncementDetailArticle announcement={data} locale="ko" />);
  expect(screen.getByRole("link", { name: announcement.title })).toHaveAttribute("href", "https://uisp.syu.ac.kr/bbs/board.php?bo_table=notice&wr_id=744");
  expect(screen.getByText(getDictionary("ko").pages.announcements.detailContentFallback)).toBeVisible();
  expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument();
});

it("shows UISP original content and links the title to the official post by ID", () => {
  render(<AnnouncementDetailArticle announcement={announcement} locale="ko" sourceContent={<p>공식 게시글 본문</p>} />);
  const text = getDictionary("ko").pages.announcements;
  expect(screen.queryByText(text.views)).not.toBeInTheDocument();
  expect(screen.getByText("공식 게시글 본문")).toBeVisible();
  expect(screen.queryByText(text.detailContentFallback)).not.toBeInTheDocument();
  const link = screen.getByRole("link", { name: announcement.title });
  expect(link).toHaveAttribute("href", "https://uisp.syu.ac.kr/bbs/board.php?bo_table=notice&wr_id=744");
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
  expect(screen.getAllByRole("link")).toEqual([link]);
});

it("offers the public original in an English detail even when the embedded notice is unavailable", () => {
  const message = getDictionary("en").pages.announcements.uispOriginalUnavailable;
  render(<AnnouncementDetailArticle announcement={announcement} locale="en" sourceContent={<p role="status">{message}</p>} />);
  expect(screen.getByRole("status")).toHaveTextContent(message);
  expect(screen.getByRole("link", { name: announcement.title }))
    .toHaveAttribute("href", "https://uisp.syu.ac.kr/bbs/board.php?bo_table=notice&wr_id=744");
});

it("does not link an invalid UISP ID or expose the replacement feed URL", () => {
  render(<AnnouncementDetailArticle announcement={{ ...announcement, id: "uisp-0?wr_id=744" }} locale="ko" />);
  expect(screen.getByRole("heading", { name: announcement.title })).toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it("shows a view count of zero when the source provides it", () => {
  render(<AnnouncementDetailArticle announcement={{ ...announcement, views: 0 }} locale="ko" />);
  expect(screen.getByText(getDictionary("ko").pages.announcements.views)).toBeVisible();
  expect(screen.getByText("0")).toBeVisible();
});

it("retains the original link for announcements from other sources", () => {
  render(<AnnouncementDetailArticle announcement={{ ...announcement, category: "academic" }} locale="ko" />);
  expect(screen.getByRole("link", { name: getDictionary("ko").pages.announcements.originalLink }))
    .toHaveAttribute("href", announcement.url);
});
