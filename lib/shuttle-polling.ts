const intervals=new WeakMap<object,{version:string;delay:number}>();
export function shuttleRefreshDelay(query?:{state:{dataUpdatedAt:number;errorUpdatedAt:number}}) {
  const version=query?`${query.state.dataUpdatedAt}:${query.state.errorUpdatedAt}`:"";
  const previous=query?intervals.get(query):undefined;
  if(previous?.version===version)return previous.delay;
  const delay=5_000+Math.floor(Math.random()*5_001);
  if(query)intervals.set(query,{version,delay});
  return delay;
}

const SHUTTLE_REQUEST_DEADLINE_MS = 12_000;

export async function withShuttleRequestDeadline<T>(
  signal: AbortSignal,
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort(signal.reason);
  if (signal.aborted) cancel();
  else signal.addEventListener("abort", cancel, { once: true });

  const timer = setTimeout(() => controller.abort(new DOMException("Shuttle response timed out", "TimeoutError")), SHUTTLE_REQUEST_DEADLINE_MS);
  try {
    // Keep the deadline until the response body has been consumed.
    return await work(controller.signal);
  } catch (error) {
    throw controller.signal.aborted ? controller.signal.reason ?? error : error;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}
