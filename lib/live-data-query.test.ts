import { afterEach, expect, it, vi } from "vitest";
import { fetchJson } from "./fetch-json";
import { liveDataRetry } from "./live-data-query";

afterEach(() => vi.unstubAllGlobals());

it.each([400, 401, 404, 429, 500, 502, 503, 504])("limits retries for status %i", async status => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status })));
  const error = await fetchJson("/live", { fallback: null, throwOnError: true }).catch(error => error);
  expect(error).toMatchObject({ status });
  expect(liveDataRetry.retry(0, error)).toBe(status >= 500);
  expect(liveDataRetry.retry(1, error)).toBe(false);
});

it("retries only a fetch failure once", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
  const error = await fetchJson("/live", { fallback: null, throwOnError: true }).catch(error => error);
  expect(liveDataRetry.retry(0, error)).toBe(true);
  expect(liveDataRetry.retry(1, error)).toBe(false);
});

it("does not retry response decoding, data conversion or timeout errors", async () => {
  const decode = new TypeError("Could not decode response");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: () => Promise.reject(decode) }));
  await expect(fetchJson("/live", { fallback: null, throwOnError: true })).rejects.toBe(decode);
  expect(liveDataRetry.retry(0, decode)).toBe(false);
  expect(liveDataRetry.retry(0, new TypeError("data.map is not a function"))).toBe(false);
  expect(liveDataRetry.retry(0, new SyntaxError())).toBe(false);
  expect(liveDataRetry.retry(0, new DOMException("timeout", "AbortError"))).toBe(false);
});

it.each(["timeout", "navigation"] as const)("honors %s with both a signal and a deadline", async cause => {
  vi.useFakeTimers();
  try {
    const request = new AbortController();
    vi.stubGlobal("fetch", vi.fn((_, { signal }: { signal: AbortSignal }) =>
      new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason))),
    ));
    const result = fetchJson("/live", {
      fallback: null, throwOnError: true, signal: request.signal, timeoutMs: 9000,
    }).catch(error => error);
    if (cause === "navigation") request.abort();
    else await vi.advanceTimersByTimeAsync(9000);
    const error = await result;
    expect(error).toMatchObject({ name: "AbortError" });
    expect(liveDataRetry.retry(0, error)).toBe(false);
    expect(request.signal.aborted).toBe(cause === "navigation");
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});
