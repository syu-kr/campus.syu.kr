import { readFile } from "node:fs/promises";
import path from "node:path";
import { analyzeStudentRestaurantImage, STUDENT_RESTAURANT_MODEL } from "./student-restaurant-openai";
import { collectStudentRestaurant, parseStudentRestaurantApiUrl, parseStudentRestaurantDispatch, reviewedStudentRestaurantMenu } from "./student-restaurant";
import { formatStudentRestaurantFailure, studentRestaurantStage } from "./student-restaurant-diagnostics";

async function main() {
  const startedAt = performance.now();
  try {
    const { review, forceAnalysis } = process.env.GITHUB_EVENT_NAME === "workflow_dispatch"
      ? await studentRestaurantStage("review_input", async () =>
        parseStudentRestaurantDispatch(JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH ?? "", "utf8"))))
      : { review: undefined, forceAnalysis: false };
    const required = review ? ["HAKSIK_API_URL"] : ["HAKSIK_API_URL", "OPENAI_API_KEY"];
    const missing = required.filter((name) => !process.env[name]?.trim());
    if (missing.length) {
      console.error(`Missing required environment variables: ${missing.join(", ")}`);
      process.exitCode = 1;
      return;
    }
    const model = process.env.OPENAI_MODEL?.trim() || STUDENT_RESTAURANT_MODEL;
    const result = await collectStudentRestaurant({
      apiUrl: await studentRestaurantStage("configuration", () => parseStudentRestaurantApiUrl(process.env.HAKSIK_API_URL!.trim())),
      outputPath: path.join(process.cwd(), "public/cafeteria/student-restaurant-1.json"),
      statePath: path.join(process.cwd(), ".cache/student-restaurant/state.json"),
      analysisContext: model,
      forceAnalysis,
      analyze: (image) => review
        ? studentRestaurantStage("review_validation", () => reviewedStudentRestaurantMenu(review, image))
        : analyzeStudentRestaurantImage(image, { apiKey: process.env.OPENAI_API_KEY!.trim(), model }),
    });
    console.log(`Manna House menu: ${result}.`);
  } catch (error) {
    console.error(`Manna House collection failed; publication stopped. ${formatStudentRestaurantFailure(error, performance.now() - startedAt)}`);
    process.exitCode = 1;
  }
}

void main();
