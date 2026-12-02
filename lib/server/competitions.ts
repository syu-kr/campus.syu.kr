import { attachAnnouncementAiSummaries } from "./announcement-ai";
import { getCompetitionDeadline } from "./competition-deadline";
import { readDailyCrawlDataJson } from "./crawl-data";
import type { DailyCrawlDataFile } from "@/lib/crawl-data-contract";
import type {
  AnnouncementCategory,
  CompetitionAnnouncement,
  CompetitionKind,
  CompetitionPageResponse,
  CompetitionSourceCategory,
  CompetitionSourceFilter,
  CompetitionStatusFilter,
} from "@/types";

export interface CompetitionQuery {
  source?: CompetitionSourceFilter;
  status?: CompetitionStatusFilter;
  query?: string;
  page?: number;
  limit?: number;
}

type RawAnnouncement = {
  id?: unknown;
  title?: unknown;
  content?: unknown;
  category?: unknown;
  date?: unknown;
  author?: unknown;
  views?: unknown;
  isImportant?: unknown;
  isPinned?: unknown;
  url?: unknown;
  sourceName?: unknown;
  sourceUrl?: unknown;
  departmentName?: unknown;
  departmentUrl?: unknown;
  departmentNames?: unknown;
  departmentUrls?: unknown;
};

const SOURCE_BY_CATEGORY: Record<
  CompetitionSourceCategory,
  DailyCrawlDataFile
> = {
  academic: "announcements-academic.json",
  campus: "announcements-campus-life.json",
  scholarship: "announcements-scholarship.json",
  event: "announcements-events.json",
  department: "announcements-departments.json",
};

const SOURCE_ORDER: CompetitionSourceCategory[] = [
  "event",
  "department",
  "academic",
  "campus",
  "scholarship",
];

const COMPETITION_CACHE_TTL_MS = 60 * 1000;
type AnalyzedCompetition = { announcement: CompetitionAnnouncement; deadline: number | null };
const competitionCache = new Map<
  CompetitionSourceCategory,
  {
    expiresAt: number;
    promise: Promise<AnalyzedCompetition[]>;
  }
>();

const KEYWORD_RULES: Array<{
  label: string;
  kind: CompetitionKind;
  terms: string[];
}> = [
  {
    label: "공모전",
    kind: "contest",
    terms: ["공모전", "공모이벤트"],
  },
  {
    label: "프로그램 공모",
    kind: "program",
    terms: ["프로젝트공모", "프로그램공모"],
  },
  {
    label: "공모",
    kind: "contest",
    terms: [
      "공모안내",
      "공모모집",
      "공모및",
      "공모/",
      "공모사업",
      "아이디어공모",
      "idea공모",
      "콘텐츠공모",
      "컨텐츠공모",
      "프로젝트공모",
      "프로그램공모",
      "후기공모",
      "수기공모",
      "에세이공모",
      "리포트공모",
      "보고서공모",
      "독후감공모",
      "ucc공모",
      "v-log공모",
      "vlog공모",
      "디자인공모",
      "사진공모",
      "포스터공모",
      "슬로건공모",
      "로고공모",
      "캐릭터공모",
      "웹툰공모",
    ],
  },
  {
    label: "경진대회",
    kind: "competition",
    terms: ["경진대회", "경시대회", "발표대회", "발명대회"],
  },
  {
    label: "해커톤",
    kind: "hackathon",
    terms: ["해커톤", "해카톤", "hackathon"],
  },
  {
    label: "데이터톤",
    kind: "competition",
    terms: ["데이터톤", "datathon"],
  },
  {
    label: "아이디어톤",
    kind: "idea",
    terms: ["아이디어톤", "ideathon", "idea공모", "아이디어공모", "아이디어챌린지", "ideachallenge"],
  },
  {
    label: "캡스톤디자인",
    kind: "capstone",
    terms: ["캡스톤디자인경진", "캡스톤경진"],
  },
  {
    label: "발표/토론",
    kind: "presentation",
    terms: [
      "말하기대회",
      "토론대회",
      "글쓰기대회",
      "에세이대회",
      "스피치릴레이",
      "스피치대회",
      "프레젠테이션경진",
      "프레젠테이션대회",
    ],
  },
  {
    label: "영상/UCC",
    kind: "contest",
    terms: ["ucc공모", "영상공모", "v-log공모", "vlog공모", "영상제작대회"],
  },
  {
    label: "대회",
    kind: "competition",
    terms: [
      "선발대회",
      "코딩테스트대회",
      "코딩대회",
      "프로그래밍경진",
      "프로그래밍대회",
      "개발자대회",
      "데이터분석대회",
      "데이터활용대회",
      "데이터경진",
      "언어능력평가대회",
      "시각화대회",
      "디자인대회",
      "미술디자인실기대회",
      "미술실기대회",
      "사진대회",
      "사진촬영대회",
      "조립대회",
      "경제유니버시아드",
      "무용대회",
      "무용경연대회",
      "버스킹대회",
      "codingcontest",
      "codingcompetition",
      "programmingcontest",
      "programmingcompetition",
      "designcontest",
      "designcompetition",
      "photographycontest",
      "photographycompetition",
      "essaycontest",
      "essaycompetition",
    ],
  },
  {
    label: "창업/피칭",
    kind: "competition",
    terms: [
      "피칭대회", "창업경진", "창업콘테스트", "창업아이디어콘테스트", "창업경연",
      "startupcontest", "startuppitchcompetition", "startuppitchcontest",
      "businessplancompetition", "pitchcompetition", "pitchcontest",
    ],
  },
  {
    label: "보안/CTF",
    kind: "competition",
    terms: [
      "보안ctf", "해킹ctf", "ctf대회", "ctf참가", "ctf모집",
      "capturetheflagcompetition", "capturetheflagcontest", "capturetheflag대회",
      "capturetheflag참가", "capturetheflag모집",
    ],
  },
];

const resultTitle = /결과\s*(?:발표|안내|공고|공개)|(?:심사|선정|선발)\s*결과|(?:수상|수상자|수상작|입상자|당선자|본선\s*진출팀)\s*(?:발표|명단|안내|공개)|(?:수상자|입상자|당선작)\s*$/;
const futureResult = /(?:발표|안내|공고|공개|선정|심사|시상)(?:는|은|이|가)?[\d\s월일년.:/()-]*(?:예정|일정|일자|계획|추후)|(?:수상|입상|당선)\s*(?:후보|추천)/;
const closedTitle = /\[(?:마감|종료|취소)\]|(?:접수|응모|신청|모집|행사|대회)\s*(?:마감|취소|종료)(?:됐습니다|되었습니다|\s*(?:완료|안내|공고|$))/;

export async function getCompetitionPage({
  source = "all",
  status = "open",
  query = "",
  page = 1,
  limit = 10,
}: CompetitionQuery): Promise<CompetitionPageResponse> {
  const normalizedPage = Math.max(1, Math.floor(page));
  const normalizedLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const normalizedQuery = normalizeText(query.trim());
  const sources = source === "all" ? SOURCE_ORDER : [source];

  const sourceItems = await Promise.all(
    sources.map((sourceCategory) => readCompetitionAnnouncements(sourceCategory)),
  );

  const now = Date.now();
  let nextStatusChangeAt = Infinity;
  const filtered = sourceItems
    .flat()
    .map(({ announcement, deadline }): CompetitionAnnouncement => {
      if (deadline === null) return announcement;
      if (deadline <= now) return { ...announcement, competitionStatus: "closed" };
      if (status !== "result") nextStatusChangeAt = Math.min(nextStatusChangeAt, deadline);
      return announcement;
    })
    .filter((announcement) =>
      status === "all" ? true : announcement.competitionStatus === status,
    )
    .filter((announcement) => {
      if (!normalizedQuery) return true;
      return getSearchText(announcement).includes(normalizedQuery);
    })
    .sort(sortCompetitionsByDate);

  const start = (normalizedPage - 1) * normalizedLimit;

  return {
    items: filtered.slice(start, start + normalizedLimit),
    total: filtered.length,
    page: normalizedPage,
    limit: normalizedLimit,
    totalPages: Math.max(1, Math.ceil(filtered.length / normalizedLimit)),
    ...(Number.isFinite(nextStatusChangeAt) ? { nextStatusChangeAt } : {}),
  };
}

async function readCompetitionAnnouncements(
  sourceCategory: CompetitionSourceCategory,
): Promise<AnalyzedCompetition[]> {
  const now = Date.now();
  const cached = competitionCache.get(sourceCategory);

  if (cached && cached.expiresAt > now) {
    return cached.promise;
  }

  const promise = readCompetitionAnnouncementsFromSource(sourceCategory).catch(
    (error) => {
      competitionCache.delete(sourceCategory);
      throw error;
    },
  );

  competitionCache.set(sourceCategory, {
    expiresAt: now + COMPETITION_CACHE_TTL_MS,
    promise,
  });

  return promise;
}

async function readCompetitionAnnouncementsFromSource(
  sourceCategory: CompetitionSourceCategory,
): Promise<AnalyzedCompetition[]> {
  const fileName = SOURCE_BY_CATEGORY[sourceCategory];
  const items = await readDailyCrawlDataJson<RawAnnouncement[]>(fileName);

  const candidates = items
    .map((item, index) => toCompetitionCandidate(item, sourceCategory, index))
    .filter((item): item is CompetitionAnnouncement => item !== null);
  const withAiSummaries = (await attachAnnouncementAiSummaries(
    candidates,
  )) as CompetitionAnnouncement[];

  const now = Date.now();
  return withAiSummaries
    .map(announcement => applyCompetitionAnalysis(announcement, now))
    .filter(item => item !== null);
}

export function toCompetitionCandidate(
  item: RawAnnouncement,
  sourceCategory: CompetitionSourceCategory,
  index: number,
): CompetitionAnnouncement | null {
  const title = readString(item.title);
  const content = readString(item.content);
  const departmentNames = readStringArray(item.departmentNames);
  const departmentUrls = readStringArray(item.departmentUrls);

  if (!title) return null;

  return {
    id: readString(item.id) || `${sourceCategory}-${index}`,
    title,
    content,
    category: toAnnouncementCategory(item.category, sourceCategory),
    sourceCategory,
    date: readString(item.date),
    author: readString(item.author),
    views: readNumber(item.views),
    isImportant: Boolean(item.isImportant),
    isPinned: Boolean(item.isPinned),
    url: readOptionalString(item.url),
    competitionStatus: "open",
    competitionKind: "contest",
    matchedKeywords: [],
    sourceName:
      readOptionalString(item.sourceName) ||
      readOptionalString(item.departmentName),
    sourceUrl:
      readOptionalString(item.sourceUrl) ||
      readOptionalString(item.departmentUrl),
    departmentNames,
    departmentUrls,
  };
}

function applyCompetitionAnalysis(
  announcement: CompetitionAnnouncement,
  now: number,
): AnalyzedCompetition | null {
  const matchedKeywords = getCompetitionMatch(announcement);

  if (matchedKeywords.length === 0) return null;
  const searchableText = getCompetitionAnalysisText(announcement);
  const title = normalizeText(announcement.title);
  const competitionStatus = resultTitle.test(title) && !futureResult.test(title) ? "result" : closedTitle.test(title) ? "closed" : "open";
  const deadline = competitionStatus === "open" ? getCompetitionDeadline(announcement, now) : null;

  return {
    deadline,
    announcement: {
      ...announcement,
      competitionStatus,
      competitionKind: getCompetitionKind(searchableText),
      matchedKeywords,
      ...(competitionStatus === "open" && deadline === null ? { deadlineUnconfirmed: true } : {}),
    },
  };
}

export function getCompetitionMatch(announcement: CompetitionAnnouncement): string[] {
  const searchableText = getCompetitionAnalysisText(announcement);
  return isExcludedCompetition(searchableText) ? [] : getMatchedKeywords(searchableText);
}

function getMatchedKeywords(searchableText: string): string[] {
  const compactText = searchableText.replace(/\s/g, "");
  return KEYWORD_RULES.flatMap((rule) =>
    rule.terms.some((term) => compactText.includes(term))
      ? [rule.label]
      : [],
  );
}

function isExcludedCompetition(searchableText: string): boolean {
  searchableText = searchableText.replace(/\s/g, "");
  if (searchableText.includes("수상안전")) return true;
  if (
    ["아산상", "인재상", "수상후보", "수상자추천", "수상추천", "포상후보",
      "표창후보", "표창대상자추천", "정부포상추천", "포상대상자추천",
    ].some((term) => searchableText.includes(term))
  ) {
    return !searchableText.includes("공모전");
  }

  if (
    searchableText.includes("체육대회") &&
    (searchableText.includes("수업") ||
      searchableText.includes("정상수업") ||
      searchableText.includes("진행요원") ||
      searchableText.includes("기간중"))
  ) {
    return true;
  }

  if (
    searchableText.includes("학술대회") &&
    !searchableText.includes("논문공모전") &&
    !searchableText.includes("논문경진")
  ) {
    return true;
  }

  return false;
}

function getCompetitionKind(searchableText: string): CompetitionKind {
  const compactText = searchableText.replace(/\s/g, "");
  const kindOrder: CompetitionKind[] = [
    "hackathon", "capstone", "idea", "presentation", "competition", "program", "contest",
  ];
  return kindOrder.find((kind) => KEYWORD_RULES.some((rule) =>
    rule.kind === kind && rule.terms.some((term) => compactText.includes(term)),
  )) ?? "contest";
}

function getSearchText(announcement: CompetitionAnnouncement): string {
  return normalizeText(
    [
      announcement.title,
      announcement.content,
      announcement.author,
      announcement.sourceName,
      ...(announcement.departmentNames || []),
      announcement.sourceCategory,
      announcement.competitionStatus,
      announcement.competitionKind,
      ...announcement.matchedKeywords,
      announcement.aiSummary?.summary,
      announcement.aiSummary?.target,
      announcement.aiSummary?.deadline,
      announcement.aiSummary?.requiredAction,
      ...(announcement.aiSummary?.keywords || []),
    ].join(" "),
  );
}

function getCompetitionAnalysisText(
  announcement: CompetitionAnnouncement,
): string {
  return normalizeText(
    [
      announcement.title,
      announcement.content,
      announcement.author,
      announcement.sourceName,
      ...(announcement.departmentNames || []),
      announcement.aiSummary?.summary,
      announcement.aiSummary?.target,
      announcement.aiSummary?.deadline,
      announcement.aiSummary?.requiredAction,
      ...(announcement.aiSummary?.keywords || []),
    ].join(" "),
  );
}

function toAnnouncementCategory(
  rawCategory: unknown,
  sourceCategory: CompetitionSourceCategory,
): AnnouncementCategory {
  if (
    rawCategory === "academic" ||
    rawCategory === "campus" ||
    rawCategory === "scholarship"
  ) {
    return rawCategory;
  }

  if (sourceCategory === "scholarship") return "scholarship";
  if (sourceCategory === "academic") return "academic";
  return "campus";
}

function sortCompetitionsByDate(
  a: CompetitionAnnouncement,
  b: CompetitionAnnouncement,
) {
  const dateDiff = parseAnnouncementDate(b.date) - parseAnnouncementDate(a.date);
  if (dateDiff !== 0) return dateDiff;

  if (a.isPinned && !b.isPinned) return -1;
  if (!a.isPinned && b.isPinned) return 1;
  if (a.isImportant && !b.isImportant) return -1;
  if (!a.isImportant && b.isImportant) return 1;

  return a.title.localeCompare(b.title, "ko");
}

function parseAnnouncementDate(date: string) {
  const normalizedDate = date.replace(/\./g, "-");
  const parsed = new Date(normalizedDate).getTime();

  return Number.isNaN(parsed) ? 0 : parsed;
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function readString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function readOptionalString(value: unknown): string | undefined {
  const text = readString(value).trim();
  return text || undefined;
}

function readNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .map(readString)
    .map((text) => text.trim())
    .filter(Boolean);
}
