import {afterEach,expect,it,vi} from "vitest";
import {shuttleRefreshDelay,withShuttleRequestDeadline} from "./shuttle-polling";
afterEach(()=>{vi.restoreAllMocks();vi.useRealTimers();});
it("draws 5–10 seconds after each completed fetch, without resetting on clock renders",()=>{
  const random=vi.spyOn(Math,"random").mockReturnValueOnce(0).mockReturnValueOnce(.999999);
  const query={state:{dataUpdatedAt:1,errorUpdatedAt:0}};
  expect(shuttleRefreshDelay(query)).toBe(5000);
  for(let render=0;render<20;render++)expect(shuttleRefreshDelay(query)).toBe(5000);
  expect(random).toHaveBeenCalledTimes(1);
  query.state.dataUpdatedAt=2;expect(shuttleRefreshDelay(query)).toBe(10000);
});

it("preserves lifecycle cancellation without waiting for the deadline", async () => {
  const parent = new AbortController();
  const result = withShuttleRequestDeadline(parent.signal, signal => new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  }));
  const failure = expect(result).rejects.toMatchObject({ name: "AbortError" });
  parent.abort();
  await failure;
});

it("clears the deadline and parent listener after a completed response", async () => {
  vi.useFakeTimers();
  const parent = new AbortController();
  const work = vi.fn(async (signal: AbortSignal) => {
    expect(signal.aborted).toBe(false);
    return "completed";
  });
  expect(await withShuttleRequestDeadline(parent.signal, work)).toBe("completed");
  const child = work.mock.calls[0][0];
  parent.abort();
  await vi.advanceTimersByTimeAsync(12_000);
  expect(child.aborted).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});
