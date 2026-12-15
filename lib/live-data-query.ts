import { FetchNetworkError } from "./fetch-json";

// Leave manual refresh and normal polling available after a single quick retry.
// A timeout has already exhausted the wait budget. Never repeat a 4xx or invalid payload.
export const liveDataRetry = {
  retry(failureCount: number, error: Error) {
    if (failureCount !== 0) return false;
    if ("status" in error) return [500, 502, 503, 504].includes(Number(error.status));
    return error instanceof FetchNetworkError;
  },
  retryDelay: 350,
};
