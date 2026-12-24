import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { getCafeteriaWeekMenus } from "../lib/cafeteria";
import { getKoreaDateTimeParts } from "../lib/korea-time";
import { parseStudentRestaurantMenu, type StudentRestaurantMenu } from "../lib/student-restaurant";
import { StudentRestaurantCollectionError, studentRestaurantStage } from "./student-restaurant-diagnostics";

const MAX_API_BYTES = 1024 * 1024;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_PATH = /^\/uploadimages\/sikdan\/[a-z0-9_-]+\.(png|jpe?g|webp)$/i;
const ANALYSIS_VERSION = 5;

export interface StudentRestaurantImage {
  bytes: Buffer;
  contentType: string;
  lastModified: string | null;
}

interface StudentRestaurantReview {
  menu: StudentRestaurantMenu;
  imageHash: string;
}

export function parseStudentRestaurantReview(event: unknown): StudentRestaurantReview | undefined {
  try {
    if (!event || typeof event !== "object" || Array.isArray(event)) throw new Error();
    const inputs = (event as Record<string, unknown>).inputs;
    if (inputs === undefined || inputs === null) return undefined;
    if (typeof inputs !== "object" || Array.isArray(inputs)) throw new Error();
    const values = inputs as Record<string, unknown>;
    const json = values.reviewed_menu_json ?? "";
    const hash = values.reviewed_image_sha256 ?? "";
    if (typeof json !== "string" || typeof hash !== "string") throw new Error();
    if (!json.trim() && !hash.trim()) return undefined;
    if (!json.trim() || json.length > MAX_API_BYTES || !/^[a-f0-9]{64}$/i.test(hash.trim())) throw new Error();
    return { menu: parseStudentRestaurantMenu(JSON.parse(json)), imageHash: hash.trim().toLowerCase() };
  } catch { throw new StudentRestaurantCollectionError("INVALID_STUDENT_RESTAURANT_REVIEW"); }
}

export function parseStudentRestaurantDispatch(event: unknown) {
  const review = parseStudentRestaurantReview(event);
  // GitHub serializes boolean workflow_dispatch inputs as strings in the event.
  const input = (event as { inputs?: Record<string, unknown> }).inputs?.reanalyze_image;
  const reanalyze = input === "true" || input === true;
  if ((reanalyze && review) || (!reanalyze && input !== undefined && input !== "false" && input !== false)) {
    throw new StudentRestaurantCollectionError("INVALID_STUDENT_RESTAURANT_REVIEW");
  }
  return { review, forceAnalysis: reanalyze || Boolean(review) };
}

export function reviewedStudentRestaurantMenu(
  review: StudentRestaurantReview,
  image: StudentRestaurantImage,
  now = new Date(),
): StudentRestaurantMenu {
  if (studentRestaurantHash(image.bytes) !== review.imageHash) throw new StudentRestaurantCollectionError("STUDENT_RESTAURANT_REVIEW_SOURCE_MISMATCH");
  const reference = Date.parse(image.lastModified ?? "");
  const menu = parseStudentRestaurantMenu({ ...review.menu, updatedAt: now.toISOString() });
  if (!Number.isFinite(reference) || menu.days.some((day) =>
    Math.abs(Date.parse(`${day.date}T00:00:00Z`) - reference) > 45 * 86_400_000)) {
    throw new StudentRestaurantCollectionError("STUDENT_RESTAURANT_REVIEW_DATE_MISMATCH");
  }
  return menu;
}

export function parseStudentRestaurantApiUrl(value: string): URL {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.hash) throw new Error();
    return url;
  } catch { throw new StudentRestaurantCollectionError("INVALID_HAKSIK_API_URL"); }
}

export function studentRestaurantImageUrl(value: unknown, apiUrl: URL): URL {
  try {
    if (!value || typeof value !== "object" || !Array.isArray((value as Record<string, unknown>).shopEntities)) throw new Error();
    const shops = (value as { shopEntities: unknown[] }).shopEntities;
    const matches = shops.filter((shop): shop is Record<string, unknown> => Boolean(shop && typeof shop === "object" && (shop as Record<string, unknown>).shopId === 165));
    if (matches.length !== 1) throw new Error();
    const shop = matches[0];
    if (!shop.menuLinkType || typeof shop.menuLinkType !== "object" || (shop.menuLinkType as Record<string, unknown>).code !== "IMAGE" ||
      typeof shop.uploadFileName !== "string" || !IMAGE_PATH.test(shop.uploadFileName)) throw new Error();
    const imageUrl = new URL(shop.uploadFileName, apiUrl.origin);
    if (imageUrl.origin !== apiUrl.origin || !IMAGE_PATH.test(imageUrl.pathname) || imageUrl.search || imageUrl.hash) throw new Error();
    return imageUrl;
  } catch { throw new StudentRestaurantCollectionError("INVALID_STUDENT_RESTAURANT_SOURCE"); }
}

async function boundedDownload(stage: "source_index_fetch" | "image_download", url: URL, maxBytes: number, allowedTypes: string[], request: typeof fetch) {
  return studentRestaurantStage(stage, async () => {
    const response = await request(url, {
      redirect: "error", signal: AbortSignal.timeout(20_000), cache: "no-store",
      headers: { Accept: allowedTypes.join(", "), "Cache-Control": "no-cache, no-store" },
    });
    const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    if (!response.ok || !allowedTypes.includes(contentType) || !response.body || Number(response.headers.get("content-length")) > maxBytes) throw new Error();
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxBytes) throw new Error();
        chunks.push(value);
      }
    } finally { await reader.cancel(); }
    if (size === 0) throw new Error();
    const modifiedHeader = response.headers.get("last-modified");
    const modifiedTime = Date.parse(modifiedHeader ?? "");
    const lastModified = Number.isFinite(modifiedTime) && new Date(modifiedTime).toUTCString() === modifiedHeader ? new Date(modifiedTime).toISOString() : null;
    return { bytes: Buffer.concat(chunks), contentType, lastModified };
  });
}

export async function downloadStudentRestaurantImage(apiUrl: URL, request: typeof fetch = fetch): Promise<StudentRestaurantImage> {
  const api = await boundedDownload("source_index_fetch", apiUrl, MAX_API_BYTES, ["application/json"], request);
  const imageUrl = await studentRestaurantStage("source_index_parse", () =>
    studentRestaurantImageUrl(JSON.parse(api.bytes.toString("utf8")), apiUrl));
  const image = await boundedDownload("image_download", imageUrl, MAX_IMAGE_BYTES, ["image/png", "image/jpeg", "image/webp"], request);
  return studentRestaurantStage("image_validation", () => {
    const { bytes, contentType } = image;
    const valid = contentType === "image/png" ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) :
      contentType === "image/jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 :
        bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
    if (!valid) throw new Error();
    return image;
  });
}

export function studentRestaurantHash(bytes: Buffer | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

async function optionalRead(file: string): Promise<string | undefined> {
  try { return await readFile(file, "utf8"); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

export interface StudentRestaurantCollectionResult {
  status: "updated" | "unchanged" | "skipped_stale";
  collectedDate: string;
  expectedDate: string;
  source: "analysis" | "cache";
  stateUpdated: boolean;
}

interface StaleSkipCheckpoint {
  analysisVersion: number;
  imageHash: string;
  analysisContextHash: string;
  collectedDate: string;
  latestAnyDate: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseStaleSkipCheckpoint(value: unknown): StaleSkipCheckpoint | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const candidate = value as Record<string, unknown>;
  if (
    candidate.analysisVersion !== ANALYSIS_VERSION ||
    typeof candidate.imageHash !== "string" ||
    typeof candidate.analysisContextHash !== "string" ||
    typeof candidate.collectedDate !== "string" ||
    typeof candidate.latestAnyDate !== "string" ||
    !ISO_DATE.test(candidate.collectedDate) ||
    !ISO_DATE.test(candidate.latestAnyDate)
  ) {
    return undefined;
  }
  return {
    analysisVersion: ANALYSIS_VERSION,
    imageHash: candidate.imageHash,
    analysisContextHash: candidate.analysisContextHash,
    collectedDate: candidate.collectedDate,
    latestAnyDate: candidate.latestAnyDate,
  };
}

function buildStateWithStaleSkip(
  parsedState: Record<string, unknown> | undefined,
  staleSkip: StaleSkipCheckpoint,
): string {
  const next: Record<string, unknown> = {};
  if (
    parsedState &&
    typeof parsedState.analysisVersion === "number" &&
    typeof parsedState.imageHash === "string" &&
    typeof parsedState.analysisContextHash === "string" &&
    typeof parsedState.outputHash === "string"
  ) {
    next.analysisVersion = parsedState.analysisVersion;
    next.imageHash = parsedState.imageHash;
    next.analysisContextHash = parsedState.analysisContextHash;
    next.outputHash = parsedState.outputHash;
  }
  next.staleSkip = staleSkip;
  return JSON.stringify(next);
}

export function getStudentRestaurantExpectedDate(now = new Date()): string {
  const { year, month, date } = getKoreaDateTimeParts(now);
  return new Date(Date.UTC(year, month - 1, date)).toISOString().slice(0, 10);
}

function getWeekStart(date: string): string {
  const monday = new Date(`${date}T00:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}

function isWeekday(date: string): boolean {
  const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay();
  return dayOfWeek !== 0 && dayOfWeek !== 6;
}

function hasConfirmedMeal(day: StudentRestaurantMenu["days"][number]): boolean {
  return [day.breakfast, day.lunch, day.dinner].some((meal) => meal !== null);
}

interface MenuFreshnessEvaluation {
  freshness: "current" | "stale";
  collectedDate: string;
  latestAnyDate: string;
  expectedDate: string;
}

function evaluateMenuFreshness(menu: StudentRestaurantMenu, now = new Date()): MenuFreshnessEvaluation {
  const confirmedDays = menu.days.filter(hasConfirmedMeal);
  if (!menu.days.length || !confirmedDays.length) {
    throw new StudentRestaurantCollectionError("STUDENT_RESTAURANT_EMPTY_ANALYSIS");
  }
  const latestAnyDate = menu.days[menu.days.length - 1].date;
  const confirmedWeekdays = confirmedDays.filter((day) => isWeekday(day.date));
  if (!confirmedWeekdays.length) {
    throw new StudentRestaurantCollectionError("STUDENT_RESTAURANT_INVALID_MENU_DATE", undefined, undefined, latestAnyDate);
  }
  const collectedDate = confirmedWeekdays[confirmedWeekdays.length - 1].date;
  const expectedDate = getStudentRestaurantExpectedDate(now);
  const currentWeekDays = getCafeteriaWeekMenus(menu.days, expectedDate);
  if (currentWeekDays.some(hasConfirmedMeal)) {
    return { freshness: "current", collectedDate, latestAnyDate, expectedDate };
  }
  const expectedWeekStart = getWeekStart(expectedDate);
  if (latestAnyDate < expectedWeekStart) {
    return { freshness: "stale", collectedDate, latestAnyDate, expectedDate };
  }
  throw new StudentRestaurantCollectionError("STUDENT_RESTAURANT_INVALID_MENU_DATE", undefined, undefined, latestAnyDate);
}

export async function collectStudentRestaurant(options: {
  apiUrl: URL;
  outputPath: string;
  statePath: string;
  analyze: (image: StudentRestaurantImage) => Promise<StudentRestaurantMenu>;
  analysisContext?: string;
  forceAnalysis?: boolean;
  failOnStale?: boolean;
  request?: typeof fetch;
}): Promise<StudentRestaurantCollectionResult> {
  const image = await downloadStudentRestaurantImage(options.apiUrl, options.request);
  const imageHash = studentRestaurantHash(image.bytes);
  const analysisContextHash = studentRestaurantHash(JSON.stringify([image.lastModified, options.analysisContext ?? ""]));
  const [previous, state] = await studentRestaurantStage("local_read", async () => [
    await optionalRead(options.outputPath), await optionalRead(options.statePath),
  ]);
  let parsedState: Record<string, unknown> | undefined;
  if (state) {
    try {
      const candidate = JSON.parse(state);
      if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
        parsedState = candidate as Record<string, unknown>;
      }
    } catch { /* A missing or invalid checkpoint must never suppress analysis. */ }
  }
  const normalCheckpointMatches = Boolean(
    previous &&
    parsedState &&
    parsedState.analysisVersion === ANALYSIS_VERSION &&
    parsedState.imageHash === imageHash &&
    parsedState.analysisContextHash === analysisContextHash &&
    parsedState.outputHash === studentRestaurantHash(previous),
  );
  if (!options.forceAnalysis && normalCheckpointMatches && previous) {
    let cachedMenu: StudentRestaurantMenu | undefined;
    try {
      cachedMenu = parseStudentRestaurantMenu(JSON.parse(previous));
    } catch { /* A missing or invalid cached menu must never suppress analysis. */ }
    if (cachedMenu) {
      const { freshness, collectedDate, expectedDate } = await studentRestaurantStage("cached_menu_validation", () =>
        evaluateMenuFreshness(cachedMenu));
      return {
        status: freshness === "stale" ? "skipped_stale" : "unchanged",
        collectedDate,
        expectedDate,
        source: "cache",
        stateUpdated: false,
      };
    }
  }
  const existingStaleSkip = parseStaleSkipCheckpoint(parsedState?.staleSkip);
  if (
    !options.forceAnalysis &&
    !options.failOnStale &&
    existingStaleSkip &&
    existingStaleSkip.imageHash === imageHash &&
    existingStaleSkip.analysisContextHash === analysisContextHash
  ) {
    const expectedDate = getStudentRestaurantExpectedDate();
    if (existingStaleSkip.latestAnyDate < getWeekStart(expectedDate)) {
      return {
        status: "skipped_stale",
        collectedDate: existingStaleSkip.collectedDate,
        expectedDate,
        source: "cache",
        stateUpdated: false,
      };
    }
  }
  const analysis = await options.analyze(image);
  const { menu, freshness, collectedDate, latestAnyDate, expectedDate } = await studentRestaurantStage("menu_validation", () => {
    const parsed = parseStudentRestaurantMenu(analysis);
    const evaluation = evaluateMenuFreshness(parsed);
    if (evaluation.freshness === "stale" && options.failOnStale) {
      throw new StudentRestaurantCollectionError("STUDENT_RESTAURANT_INVALID_MENU_DATE", undefined, undefined, evaluation.collectedDate);
    }
    return { menu: parsed, ...evaluation };
  });
  if (freshness === "stale") {
    const nextStaleSkip: StaleSkipCheckpoint = {
      analysisVersion: ANALYSIS_VERSION,
      imageHash,
      analysisContextHash,
      collectedDate,
      latestAnyDate,
    };
    const staleSkipUnchanged = Boolean(
      existingStaleSkip &&
      existingStaleSkip.imageHash === nextStaleSkip.imageHash &&
      existingStaleSkip.analysisContextHash === nextStaleSkip.analysisContextHash &&
      existingStaleSkip.collectedDate === nextStaleSkip.collectedDate &&
      existingStaleSkip.latestAnyDate === nextStaleSkip.latestAnyDate,
    );
    if (normalCheckpointMatches || staleSkipUnchanged) {
      return { status: "skipped_stale", collectedDate, expectedDate, source: "analysis", stateUpdated: false };
    }
    const nextState = buildStateWithStaleSkip(parsedState, nextStaleSkip);
    const stateTemp = `${options.statePath}.tmp`;
    await studentRestaurantStage("local_write", async () => {
      try {
        await mkdir(path.dirname(options.statePath), { recursive: true });
        await writeFile(stateTemp, nextState, { mode: 0o600 });
        await rename(stateTemp, options.statePath);
      } finally {
        await rm(stateTemp, { force: true });
      }
    });
    return { status: "skipped_stale", collectedDate, expectedDate, source: "analysis", stateUpdated: true };
  }
  const output = `${JSON.stringify(menu, null, 2)}\n`;
  const nextState = JSON.stringify({ analysisVersion: ANALYSIS_VERSION, imageHash, analysisContextHash, outputHash: studentRestaurantHash(output) });
  const outputTemp = `${options.outputPath}.tmp`;
  const stateTemp = `${options.statePath}.tmp`;
  await studentRestaurantStage("local_write", async () => {
    try {
      await mkdir(path.dirname(options.outputPath), { recursive: true });
      await mkdir(path.dirname(options.statePath), { recursive: true });
      await writeFile(outputTemp, output, { mode: 0o600 });
      await writeFile(stateTemp, nextState, { mode: 0o600 });
      await rename(outputTemp, options.outputPath);
      await rename(stateTemp, options.statePath);
    } finally {
      await Promise.all([rm(outputTemp, { force: true }), rm(stateTemp, { force: true })]);
    }
  });
  return { status: "updated", collectedDate, expectedDate, source: "analysis", stateUpdated: true };
}
