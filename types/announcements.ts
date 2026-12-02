export type AnnouncementCategory =
  | "academic"
  | "campus"
  | "scholarship"
  | "sw"
  | "uisp";

export type HomeNoticeCategory = AnnouncementCategory | "service";

export interface AnnouncementSourceStatus {
  category: AnnouncementCategory;
  status: "fresh" | "stale" | "bundled" | "unknown";
  lastSuccessAt?: string;
}

export interface AnnouncementFeed {
  items: Announcement[];
  sources?: AnnouncementSourceStatus[];
}

export interface AnnouncementAiSummary {
  summary: string;
  target: string;
  deadline: string;
  requiredAction: string;
  keywords: string[];
  importance: "low" | "normal" | "high";
  confidence: "low" | "medium" | "high";
  generatedAt: string;
  sourceHash: string;
  inputHash?: string;
  contentSource?: "detail" | "json" | "metadata";
  detailContentHash?: string;
  provider?: "openai" | "supilot";
  model?: string;
  promptVersion?: string;
  schemaVersion?: number;
  generationFingerprint?: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: AnnouncementCategory;
  date: string;
  author: string;
  views?: number;
  isImportant: boolean;
  isPinned?: boolean;
  url?: string;
  aiSummary?: AnnouncementAiSummary;
}

export interface ServiceNotice {
  modifiedAt?: string;
  startsAt?: string | null;
  endsAt?: string | null;
  lang?: "ko" | "en";
  id: string;
  slug: string;
  title: string;
  date: string;
  author: string;
  excerpt?: string;
}
