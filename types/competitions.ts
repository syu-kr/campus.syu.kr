import type { Announcement, AnnouncementCategory } from "./announcements";

export type CompetitionSourceCategory =
  | Exclude<AnnouncementCategory, "sw" | "uisp">
  | "event"
  | "department";

export type CompetitionSourceFilter = CompetitionSourceCategory | "all";

export type CompetitionStatus = "open" | "result" | "closed";

export type CompetitionStatusFilter = CompetitionStatus | "all";

export type CompetitionKind =
  | "contest"
  | "competition"
  | "hackathon"
  | "idea"
  | "capstone"
  | "presentation"
  | "program";

export interface CompetitionAnnouncement
  extends Omit<Announcement, "category"> {
  category: AnnouncementCategory;
  sourceCategory: CompetitionSourceCategory;
  competitionStatus: CompetitionStatus;
  deadlineUnconfirmed?: true;
  competitionKind: CompetitionKind;
  matchedKeywords: string[];
  sourceName?: string;
  sourceUrl?: string;
  departmentNames?: string[];
  departmentUrls?: string[];
}

export interface CompetitionPageResponse {
  items: CompetitionAnnouncement[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  nextStatusChangeAt?: number;
}
