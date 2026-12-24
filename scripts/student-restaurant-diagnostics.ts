const ANALYSIS_FAILED = "STUDENT_RESTAURANT_ANALYSIS_FAILED";

const STAGE_FAILURES = {
  configuration: "INVALID_HAKSIK_API_URL",
  review_input: "INVALID_STUDENT_RESTAURANT_REVIEW",
  review_validation: "INVALID_STUDENT_RESTAURANT_REVIEW",
  source_index_fetch: "STUDENT_RESTAURANT_DOWNLOAD_FAILED",
  source_index_parse: "INVALID_STUDENT_RESTAURANT_SOURCE",
  image_download: "STUDENT_RESTAURANT_DOWNLOAD_FAILED",
  image_validation: "INVALID_STUDENT_RESTAURANT_IMAGE",
  image_preparation: "STUDENT_RESTAURANT_IMAGE_PREPARATION_FAILED",
  model_client: ANALYSIS_FAILED,
  model_request: "STUDENT_RESTAURANT_OPENAI_REQUEST_FAILED",
  model_result: ANALYSIS_FAILED,
  model_date: ANALYSIS_FAILED,
  model_validation: ANALYSIS_FAILED,
  cached_menu_validation: ANALYSIS_FAILED,
  menu_validation: ANALYSIS_FAILED,
  local_read: "STUDENT_RESTAURANT_READ_FAILED",
  local_write: "STUDENT_RESTAURANT_WRITE_FAILED",
} as const;

type Stage = keyof typeof STAGE_FAILURES;
type Column = "menu" | "ingredients";
type Failure = (typeof STAGE_FAILURES)[Stage]
  | "STUDENT_RESTAURANT_OPENAI_INSUFFICIENT_QUOTA"
  | "STUDENT_RESTAURANT_OPENAI_RATE_LIMIT_EXCEEDED"
  | "STUDENT_RESTAURANT_DATE_WEEKDAY_MISMATCH"
  | "STUDENT_RESTAURANT_EMPTY_ANALYSIS"
  | "STUDENT_RESTAURANT_INVALID_MENU_DATE"
  | "STUDENT_RESTAURANT_REVIEW_SOURCE_MISMATCH"
  | "STUDENT_RESTAURANT_REVIEW_DATE_MISMATCH";

interface StageDiagnostic {
  stage: Stage;
  elapsedMs: number;
  column?: Column;
}

export class StudentRestaurantCollectionError extends Error {
  constructor(
    readonly failure: Failure,
    readonly httpStatus?: number,
    readonly diagnostic?: StageDiagnostic,
    readonly collectedDate?: string,
  ) {
    super(failure);
  }
}

export async function studentRestaurantStage<T>(stage: Stage, operation: () => T | Promise<T>, column?: Column): Promise<T> {
  const startedAt = performance.now();
  try {
    return await operation();
  } catch (error) {
    const classified = error instanceof StudentRestaurantCollectionError ? error : undefined;
    if (classified?.diagnostic) throw classified;
    throw new StudentRestaurantCollectionError(
      classified?.failure ?? STAGE_FAILURES[stage],
      classified?.httpStatus,
      {
        stage,
        column,
        elapsedMs: Math.round(performance.now() - startedAt),
      },
      classified?.collectedDate,
    );
  }
}

export function formatStudentRestaurantFailure(error: unknown, elapsedMs: number): string {
  const total = `elapsed_ms=${Math.round(elapsedMs)}`;
  if (!(error instanceof StudentRestaurantCollectionError)) return `UNEXPECTED_FAILURE stage=unknown ${total}`;
  const status = error.httpStatus ? ` (HTTP ${error.httpStatus})` : "";
  if (!error.diagnostic) return `${error.failure}${status} stage=unknown ${total}`;
  const { stage, column, elapsedMs: stageElapsedMs } = error.diagnostic;
  const columnLabel = column ? ` column=${column}` : "";
  return `${error.failure}${status} stage=${stage}${columnLabel} stage_elapsed_ms=${stageElapsedMs} ${total}`;
}
