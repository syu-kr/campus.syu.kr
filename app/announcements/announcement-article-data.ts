import type { Announcement } from "@/types";

// Keep the full source for SEO and summary validation on the server. Only the
// fields rendered or translated by the article cross the client boundary.
export function getAnnouncementArticleData(announcement: Announcement) {
  const { id, category, title, content, date, author, views, isImportant, isPinned, url, aiSummary } = announcement;
  return {
    id, category, title, content, date, author, isImportant,
    ...(views !== undefined && { views }),
    ...(isPinned !== undefined && { isPinned }),
    ...(category !== "uisp" && url && { url }),
    ...(aiSummary && {
      aiSummary: {
        summary: aiSummary.summary,
        target: aiSummary.target,
        deadline: aiSummary.deadline,
        requiredAction: aiSummary.requiredAction,
        keywords: aiSummary.keywords,
        importance: aiSummary.importance,
      },
    }),
  };
}
