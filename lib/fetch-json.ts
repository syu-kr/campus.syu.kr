// Only a failure before fetch returns a response is eligible for a network retry.
export class FetchNetworkError extends TypeError {}

export type FetchJsonOptions<T> = Omit<RequestInit, "cache"> & {
  cache?: RequestCache;
  fallback: T;
  noStore?: boolean;
  throwOnError?: boolean;
  timeoutMs?: number;
};

export async function fetchJson<T>(
  input: RequestInfo | URL,
  {
    fallback,
    noStore = true,
    throwOnError = false,
    timeoutMs,
    ...init
  }: FetchJsonOptions<T>,
): Promise<T> {
  const controller = timeoutMs ? new AbortController() : undefined;
  const cancel = () => controller?.abort(init.signal?.reason);
  if (controller && init.signal) {
    if (init.signal.aborted) cancel();
    else init.signal.addEventListener("abort", cancel, { once: true });
  }
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : undefined;

  let response: Response | undefined;
  try {
    const requestInit: RequestInit = {
      ...init,
      cache: noStore ? "no-store" : init.cache,
      signal: controller?.signal ?? init.signal,
    };

    response = await fetch(input, requestInit);

    if (!response.ok) {
      if (throwOnError) {
        throw Object.assign(new Error(`Request failed with status ${response.status}`), { status: response.status });
      }
      return fallback;
    }

    const data = await response.json();
    return (data ?? fallback) as T;
  } catch (error) {
    if (throwOnError) {
      if (!response && error instanceof TypeError && !(controller?.signal ?? init.signal)?.aborted) {
        throw new FetchNetworkError(error.message, { cause: error });
      }
      throw error;
    }
    return fallback;
  } finally {
    if (controller) init.signal?.removeEventListener("abort", cancel);
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}
