import { appendFile, readFile } from "node:fs/promises";
import path from "node:path";
import type { StudentRestaurantMenu } from "../lib/student-restaurant";
import { analyzeStudentRestaurantImage, STUDENT_RESTAURANT_MODEL } from "./student-restaurant-openai";
import {
  collectStudentRestaurant,
  getStudentRestaurantExpectedDate,
  parseStudentRestaurantApiUrl,
  parseStudentRestaurantDispatch,
  reviewedStudentRestaurantMenu,
  type StudentRestaurantImage,
} from "./student-restaurant";
import {
  formatStudentRestaurantFailure,
  StudentRestaurantCollectionError,
  studentRestaurantStage,
} from "./student-restaurant-diagnostics";

type StepSummaryStatus = "updated" | "unchanged" | "skipped_stale" | "failed";

async function appendGitHubFile(filePath: string | undefined, content: string): Promise<void> {
  const trimmed = filePath?.trim();
  if (!trimmed) return;
  await appendFile(trimmed, content, "utf8");
}

function formatSummaryLine(status: StepSummaryStatus, collectedDate: string, expectedDate: string): string {
  return `만나의집(기숙사 식당): status=${status} | 기준일=${collectedDate} | 기대일=${expectedDate}`;
}

export async function runStudentRestaurantCollection(options?: {
  env?: Record<string, string | undefined>;
  cwd?: string;
  request?: typeof fetch;
  analyze?: (image: StudentRestaurantImage) => Promise<StudentRestaurantMenu>;
  log?: (message: string) => void;
  error?: (message: string) => void;
}): Promise<number> {
  const startedAt = performance.now();
  const env = options?.env ?? process.env;
  const cwd = options?.cwd ?? process.cwd();
  const log = options?.log ?? console.log;
  const errorLog = options?.error ?? console.error;
  const expectedDate = getStudentRestaurantExpectedDate();

  try {
    const { review, forceAnalysis } = env.GITHUB_EVENT_NAME === "workflow_dispatch"
      ? await studentRestaurantStage("review_input", async () =>
        parseStudentRestaurantDispatch(JSON.parse(await readFile(env.GITHUB_EVENT_PATH ?? "", "utf8"))))
      : { review: undefined, forceAnalysis: false };
    const required = review || options?.analyze ? ["HAKSIK_API_URL"] : ["HAKSIK_API_URL", "OPENAI_API_KEY"];
    const missing = required.filter((name) => !env[name]?.trim());
    if (missing.length) {
      errorLog(`Missing required environment variables: ${missing.join(", ")}`);
      await appendGitHubFile(env.GITHUB_OUTPUT, `status=failed\ncollected_date=none\nexpected_date=${expectedDate}\nstate_updated=false\n`).catch(() => {});
      await appendGitHubFile(env.GITHUB_STEP_SUMMARY, `${formatSummaryLine("failed", "none", expectedDate)}\n`).catch(() => {});
      return 1;
    }
    const model = env.OPENAI_MODEL?.trim() || STUDENT_RESTAURANT_MODEL;
    const result = await collectStudentRestaurant({
      apiUrl: await studentRestaurantStage("configuration", () => parseStudentRestaurantApiUrl(env.HAKSIK_API_URL!.trim())),
      outputPath: path.join(cwd, "public/cafeteria/student-restaurant-1.json"),
      statePath: path.join(cwd, ".cache/student-restaurant/state.json"),
      analysisContext: model,
      forceAnalysis,
      failOnStale: Boolean(review),
      request: options?.request,
      analyze: (image) => review
        ? studentRestaurantStage("review_validation", () => reviewedStudentRestaurantMenu(review, image))
        : options?.analyze
          ? options.analyze(image)
          : analyzeStudentRestaurantImage(image, { apiKey: env.OPENAI_API_KEY!.trim(), model }),
    });
    await appendGitHubFile(
      env.GITHUB_OUTPUT,
      `status=${result.status}\ncollected_date=${result.collectedDate}\nexpected_date=${result.expectedDate}\nstate_updated=${result.stateUpdated ? "true" : "false"}\n`,
    );
    await appendGitHubFile(
      env.GITHUB_STEP_SUMMARY,
      `${formatSummaryLine(result.status, result.collectedDate, result.expectedDate)}\n`,
    );
    if (result.status === "skipped_stale") {
      const staleMessage = `이전 일자 유지: 수집일 ${result.collectedDate} / 기대일 ${result.expectedDate}`;
      log(`::warning::${staleMessage}`);
      log(`Manna House menu: ${result.status} (${staleMessage}; source=${result.source}).`);
    } else {
      log(`Manna House menu: ${result.status} (collected=${result.collectedDate}, expected=${result.expectedDate}).`);
    }
    return 0;
  } catch (error) {
    const collectedDate = error instanceof StudentRestaurantCollectionError &&
      error.collectedDate &&
      /^\d{4}-\d{2}-\d{2}$/.test(error.collectedDate)
      ? error.collectedDate
      : "none";
    errorLog(`Manna House collection failed; publication stopped. ${formatStudentRestaurantFailure(error, performance.now() - startedAt)}`);
    await appendGitHubFile(env.GITHUB_OUTPUT, `status=failed\ncollected_date=${collectedDate}\nexpected_date=${expectedDate}\nstate_updated=false\n`).catch(() => {});
    await appendGitHubFile(env.GITHUB_STEP_SUMMARY, `${formatSummaryLine("failed", collectedDate, expectedDate)}\n`).catch(() => {});
    return 1;
  }
}

async function main() {
  process.exitCode = await runStudentRestaurantCollection();
}

if (typeof require !== "undefined" && require.main === module) {
  void main();
}
