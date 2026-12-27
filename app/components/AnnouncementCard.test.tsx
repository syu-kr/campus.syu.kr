import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Announcement } from "@/types";
import { getDictionary } from "@/lib/i18n";
import { AnnouncementCard } from "./AnnouncementCard";
import { HomeNoticeCard } from "./HomeNoticeCard";
import { LocaleProvider } from "./LocaleProvider";
import { ClientLocaleProvider } from "./LocaleContext";
import { PageTranslationStatus } from "./ContentTranslation";
import { announcementTranslationFields } from "@/lib/content-translation";

vi.mock("next/navigation", () => ({ usePathname: () => "/en" }));
afterEach(() => vi.unstubAllGlobals());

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

it("keeps the author for assistive technology when it repeats the localized category", () => {
  const ko = getDictionary("ko");
  const card = { ...announcement, id: "uisp-743", category: "uisp" as const, author: ko.categories.uisp, isPinned: true };
  const { rerender } = render(<AnnouncementCard announcement={card} />);
  const author = screen.getByText(ko.pages.announcements.author).parentElement!;
  expect(author).toHaveClass("sr-only");
  expect(author).toHaveTextContent(card.author);
  expect(screen.getByText(ko.labels.pinned)).toBeVisible();

  rerender(<LocaleProvider locale="en"><AnnouncementCard announcement={card} /></LocaleProvider>);
  expect(screen.getByText(getDictionary("en").categories.uisp)).toBeVisible();
  expect(screen.getByText(card.author).parentElement).not.toHaveClass("sr-only");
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
  expect(screen.getByText(labels.caution)).toBeVisible();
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
  expect(screen.getByRole("list", { name: labels.fields.keywords })).toHaveTextContent("신청");
  expect(screen.getByText(labels.confidence.high)).toBeVisible();
  expect(screen.getByText(dictionary.pages.announcements.sourceNotice)).toBeVisible();
  expect(container.querySelector("a a")).toBeNull();
});

it.each(["ko", "en"] as const)("combines missing actions into one localized notice in %s", locale => {
  const labels = getDictionary(locale).labels.aiSummaryDetails;
  const item = { ...summarizedAnnouncement, aiSummary: {
    ...summarizedAnnouncement.aiSummary!, deadline: " UNKNOWN ", requiredAction: "원문 확인 필요",
  } };
  render(<LocaleProvider locale={locale}><AnnouncementCard announcement={item} /></LocaleProvider>);
  expect(screen.getByText(labels.unconfirmedActions)).toBeVisible();
  expect(screen.queryByText(labels.caution)).toBeNull();
  expect(screen.queryByText(labels.fields.deadline)).toBeNull();
  expect(screen.getByText(labels.more)).toBeVisible();
  expect(announcementTranslationFields(item)).not.toHaveProperty(["aiSummary.requiredAction"]);
});

it.each([
  ["2026-10-31", "  ", "2026-10-31"],
  ["unknown", "원문 확인 후 신청서 제출", "원문 확인 후 신청서 제출"],
])("keeps the available action and identifies only the missing field (%s, %s)", (deadline, requiredAction, expected) => {
  const labels = getDictionary("ko").labels.aiSummaryDetails;
  const item = { ...summarizedAnnouncement, aiSummary: { ...summarizedAnnouncement.aiSummary!, deadline, requiredAction } };
  render(<AnnouncementCard announcement={item} />);
  expect(screen.getByText(expected)).toBeVisible();
  expect(screen.getByText(labels.empty).tagName).toBe("DD");
  expect(screen.queryByText(labels.unconfirmedActions)).toBeNull();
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

it("keeps cached headlines, retries only blocked text and translates hidden preview fields on expansion", async () => {
  const item = { ...summarizedAnnouncement, id: "daily-limit-preview" };
  const originals = announcementTranslationFields(item);
  const calls: string[][][] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url, options) => {
    const requests: { fields: string[] }[] = JSON.parse(options.body).requests;
    calls.push(requests.map(request => request.fields));
    return Response.json({ results: requests.map(({ fields }) =>
      calls.length === 1 && fields.includes("aiSummary.summary")
        ? { ok: false, status: 429, code: "TRANSLATION_DAILY_LIMIT" }
        : { ok: true, result: { target: "en", provider: "google", originals,
          translations: Object.fromEntries(fields.map(field => [field, "English " + field])) } }) });
  }));
  render(<LocaleProvider locale="en"><PageTranslationStatus /><HomeNoticeCard notice={{ type: "announcement", data: item }} /></LocaleProvider>);
  expect(await screen.findByRole("heading", { name: "English title" })).toHaveAttribute("lang", "en-x-mtfrom-ko");
  expect(screen.getByText("테스트 요약 내용")).toHaveAttribute("lang", "ko");
  expect(screen.getByRole("status").textContent).toBe("Some content is available in Korean only.");
  expect(calls).toEqual([[["title"], ["aiSummary.summary"]]]);
  fireEvent.click(screen.getByRole("button", { name: "Retry translation" }));
  expect(await screen.findByText("English aiSummary.summary")).toHaveAttribute("lang", "en-x-mtfrom-ko");
  expect(calls[1]).toEqual([["aiSummary.summary"]]);
  expect(screen.getByRole("status")).toHaveTextContent("Automatic translation");
  fireEvent.click(screen.getByText(getDictionary("en").labels.aiSummaryDetails.previewMore));
  await waitFor(() => expect(screen.getByText("English aiSummary.requiredAction")).toBeVisible());
  expect(calls[2]).toEqual([["aiSummary.keywords.0", "aiSummary.requiredAction", "aiSummary.target"]]);
});
