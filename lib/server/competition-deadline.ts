import { getKoreaDateTimeParts } from "../korea-time";

const datePattern = /(?<![\d./-])(?:(20\d{2})\s*[년./-]\s*)?(\d{1,2})\s*[월./-]\s*(\d{1,2})(?!\d)(?:\s*일)?(?:\.?\s*\([월화수목금토일](?:요일)?\))?/g;
const timePattern = /^\s*\.?\s*(?:(오전|오후)\s*)?(\d{1,2})(?:\s*:\s*(\d{2})|\s*시(?:\s*(\d{1,2})\s*분)?)/;
const applicationLabel = /(?:접수|응모|신청|지원|모집)\s*(?:기간|일시|마감|기한|[:：])/;
const otherPeriod = /(?:결과\s*(?:발표|안내)|수상자\s*발표|(?:심사|면접|행사|대회)\s*(?:일정|기간)|시상(?:식|\s*일정)|등록금|참가비|납부|서류\s*제출)/;
const rangeStart = /^\s*\.?\s*(?:[~∼～–—]|-\s|부터)/;
const applicationDeadlineAnnotation = /^\s*\.?\s*[-–—]\s+(?:(?:참가\s*)?(?:접수|응모|신청|지원|모집)|(?:참가\s*신청서|지원서|응모작)[^\d~∼～–—-]*제출)\s*(?:마감|기한)[\s.!]*$/;
const shortRangeEnd = /^\s*\.?\s*(?:[~∼～–—]|-\s|부터)\s*(\d{1,2})\s*일(?:\.?\s*\([월화수목금토일](?:요일)?\))?/;
const dayMs = 86_400_000;
const koreaOffsetMs = 9 * 60 * 60 * 1000;

export function getCompetitionDeadline(
  announcement: { date: string; title: string; content?: string; aiSummary?: { deadline?: string } },
  now: number,
): number | null {
  const published = announcement.date.matchAll(datePattern).next().value;
  const reference = published?.[1]
    ? { year: Number(published[1]), month: Number(published[2]) }
    : getKoreaDateTimeParts(new Date(now));
  return readDeadline([announcement.title, announcement.content].join("\n"), reference, true) ??
    readDeadline(announcement.aiSummary?.deadline ?? "", reference, false);
}

function readDeadline(text: string, reference: { year: number; month: number }, requireLabel: boolean) {
  const parts = text.split(/[\r\n;,]|\s+\/\s+/).map(part => part.trim()).filter(Boolean);
  const onlyLabeled = requireLabel || parts.some(part => applicationLabel.test(part));
  let latest = -Infinity;
  for (const [index, part] of parts.entries()) {
    const cutoff = part.search(otherPeriod);
    const scope = cutoff < 0 ? part : part.slice(0, cutoff);
    const label = applicationLabel.exec(scope);
    if (onlyLabeled && !label) continue;
    // A standalone heading may precede the actual period on the next line.
    const following = parts[index + 1];
    const headingOnly = label && !scope.slice(label.index + label[0].length).replace(/[:：\s]/g, "");
    const value = headingOnly && following && !otherPeriod.test(following) && !applicationLabel.test(following)
      ? `${scope} ${following}`
      : scope;
    const end = readPeriodEnd(value, reference);
    if (end !== null) latest = Math.max(latest, end);
  }
  return Number.isFinite(latest) ? latest : null;
}

function readPeriodEnd(value: string, reference: { year: number; month: number }) {
  const dates = Array.from(value.matchAll(datePattern));
  const end = dates.at(-1);
  if (!end || /상시/.test(value)) return null;

  let year = reference.year;
  let previousMonth = reference.month;
  for (const date of dates) {
    const month = Number(date[2]);
    if (date[1]) year = Number(date[1]);
    else if (previousMonth >= 11 && month <= 2) year += 1;
    previousMonth = month;
  }

  const month = Number(end[2]);
  let day = Number(end[3]);
  let tail = value.slice((end.index ?? 0) + end[0].length);
  let time = timePattern.exec(tail);
  let following = time ? tail.slice(time[0].length) : tail;
  const shortEnd = shortRangeEnd.exec(following);
  if (shortEnd) {
    day = Number(shortEnd[1]);
    if (day < Number(end[3])) return null;
    tail = following.slice(shortEnd[0].length);
    time = timePattern.exec(tail);
    following = time ? tail.slice(time[0].length) : tail;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;

  const incompleteRange = rangeStart.test(following) && !applicationDeadlineAnnotation.test(following);
  if (incompleteRange || /^\s*(?:이후|오픈|시작)/.test(following)) return null;
  if (!time) return date.getTime() - koreaOffsetMs + dayMs;

  let hour = Number(time[2]);
  const minute = Number(time[3] ?? time[4] ?? 0);
  if (minute >= 60 || hour > 24 || (hour === 24 && minute !== 0)) return null;
  if (time[1]) {
    if (hour < 1 || hour > 12) return null;
    hour = hour % 12 + (time[1] === "오후" ? 12 : 0);
  }
  return date.getTime() - koreaOffsetMs + (hour * 60 + minute) * 60_000;
}
