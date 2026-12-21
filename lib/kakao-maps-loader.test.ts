import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mockKakaoMaps } from "@/tests/kakao-maps-mock";

beforeEach(() => { vi.resetModules();vi.useFakeTimers();vi.stubEnv("NEXT_PUBLIC_KAKAO_MAP_KEY", "public-test-key");delete window.kakao;document.getElementById("kakao-maps-sdk")?.remove(); });
afterEach(() => { vi.useRealTimers();vi.unstubAllEnvs();vi.unstubAllGlobals();delete window.kakao;document.getElementById("kakao-maps-sdk")?.remove(); });

it("does not request a script without a public key", async () => {
  vi.stubEnv("NEXT_PUBLIC_KAKAO_MAP_KEY", "");
  const { loadKakaoMapsSdk } = await import("./kakao-maps-loader");
  expect(await loadKakaoMapsSdk()).toBe(false);expect(document.getElementById("kakao-maps-sdk")).toBeNull();
});

it("shares concurrent requests, caps a script that never completes and permits a successful retry", async () => {
  const { loadKakaoMapsSdk } = await import("./kakao-maps-loader");
  const first = loadKakaoMapsSdk();expect(loadKakaoMapsSdk()).toBe(first);
  const failedScript = document.getElementById("kakao-maps-sdk");
  await vi.advanceTimersByTimeAsync(10_001);
  expect(await first).toBe(false);expect(failedScript?.isConnected).toBe(false);
  const retry = loadKakaoMapsSdk(), script = document.getElementById("kakao-maps-sdk");
  expect(script).not.toBe(failedScript);mockKakaoMaps();script!.dispatchEvent(new Event("load"));
  expect(await retry).toBe(true);expect(vi.getTimerCount()).toBe(0);
});

it("allows the core map script its own load window and skips the unused services bundle", async () => {
  const { loadKakaoMapsSdk } = await import("./kakao-maps-loader");
  const request = loadKakaoMapsSdk();
  const script = document.querySelector<HTMLScriptElement>("#kakao-maps-sdk")!;
  const params = new URL(script.src).searchParams;
  expect.soft(params.has("libraries")).toBe(false);
  expect(params.get("autoload")).toBe("false");
  await vi.advanceTimersByTimeAsync(6_100);
  let ready!: () => void;
  window.kakao = { maps: { load: (callback: () => void) => { ready = callback; } } as unknown as KakaoMapsNamespace };
  script.dispatchEvent(new Event("load"));
  await vi.advanceTimersByTimeAsync(6_100);
  expect.soft(loadKakaoMapsSdk()).toBe(request);
  mockKakaoMaps();
  ready();
  expect(await request).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

it("retries the core after the SDK has shared a stalled maps object with daum", async () => {
  const { loadKakaoMapsSdk } = await import("./kakao-maps-loader");
  const core = document.createElement("script");
  core.src = "https://t1.daumcdn.net/mapjsapi/js/main/4.5.34/kakao.js";
  const stalled = { load: () => document.head.appendChild(core) } as unknown as KakaoMapsNamespace;
  const kakao = { maps: stalled, other: true };
  const daum = { maps: stalled, other: true };
  vi.stubGlobal("daum", daum);
  try {
    const first = loadKakaoMapsSdk();
    window.kakao = kakao;
    document.getElementById("kakao-maps-sdk")!.dispatchEvent(new Event("load"));
    core.dispatchEvent(new Event("error"));
    expect.soft(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(10_001);
    expect(await first).toBe(false);
    expect.soft(core.isConnected).toBe(false);
    const retry = loadKakaoMapsSdk();
    expect(loadKakaoMapsSdk()).toBe(retry);
    expect(window.kakao).toBe(kakao);
    expect(kakao.maps).toBeUndefined();
    expect(daum.maps).toBeUndefined();
    expect(daum.other && kakao.other).toBe(true);
    mockKakaoMaps();
    document.getElementById("kakao-maps-sdk")!.dispatchEvent(new Event("load"));
    expect(await retry).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    core.remove();
  }
});

it("discards only the timed-out core and preserves a different maps instance", async () => {
  const { loadKakaoMapsSdk } = await import("./kakao-maps-loader");
  const first = loadKakaoMapsSdk();
  const stalled = { load: vi.fn() } as unknown as KakaoMapsNamespace;
  const other = { load: vi.fn() } as unknown as KakaoMapsNamespace;
  window.kakao = { maps: stalled };
  vi.stubGlobal("daum", { maps: other });
  document.getElementById("kakao-maps-sdk")!.dispatchEvent(new Event("load"));
  await vi.advanceTimersByTimeAsync(10_001);
  expect(await first).toBe(false);
  const retry = loadKakaoMapsSdk();
  expect(window.kakao.maps).not.toBe(stalled);
  expect(Reflect.get(window, "daum").maps).toBe(other);
  mockKakaoMaps();
  document.getElementById("kakao-maps-sdk")!.dispatchEvent(new Event("load"));
  expect(await retry).toBe(true);
});

it("does not let a late SDK callback clear a retry or schedule more polls", async () => {
  const { loadKakaoMapsSdk } = await import("./kakao-maps-loader");
  let late!: () => void;
  window.kakao = { maps: { load: (callback: () => void) => { late = callback; } } as unknown as KakaoMapsNamespace };
  const first = loadKakaoMapsSdk();
  document.getElementById("kakao-maps-sdk")!.dispatchEvent(new Event("load"));
  await vi.advanceTimersByTimeAsync(10_001);
  expect(await first).toBe(false);
  const retry = loadKakaoMapsSdk();
  late();
  expect(loadKakaoMapsSdk()).toBe(retry);
  mockKakaoMaps();
  document.getElementById("kakao-maps-sdk")!.dispatchEvent(new Event("load"));
  expect(await retry).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

it("does not cache a network failure permanently", async () => {
  const { loadKakaoMapsSdk } = await import("./kakao-maps-loader");
  const first = loadKakaoMapsSdk();document.getElementById("kakao-maps-sdk")!.dispatchEvent(new Event("error"));
  expect(await first).toBe(false);expect(vi.getTimerCount()).toBe(0);
  const retry = loadKakaoMapsSdk();expect(document.querySelectorAll("#kakao-maps-sdk")).toHaveLength(1);
  mockKakaoMaps();document.getElementById("kakao-maps-sdk")!.dispatchEvent(new Event("load"));expect(await retry).toBe(true);
});

it("also caps an SDK load callback that never fires", async () => {
  const { loadKakaoMapsSdk } = await import("./kakao-maps-loader");
  window.kakao = { maps: { load: vi.fn() } as unknown as KakaoMapsNamespace };
  const request = loadKakaoMapsSdk();document.getElementById("kakao-maps-sdk")!.dispatchEvent(new Event("load"));
  await vi.advanceTimersByTimeAsync(10_001);
  expect(await request).toBe(false);expect(document.getElementById("kakao-maps-sdk")).toBeNull();expect(vi.getTimerCount()).toBe(0);
});

it("reuses an existing SDK script and initializes it without appending another", async () => {
  const script = document.createElement("script");script.id = "kakao-maps-sdk";document.head.appendChild(script);
  window.kakao = { maps: { load: (callback: () => void) => { mockKakaoMaps();callback(); } } as unknown as KakaoMapsNamespace };
  const { loadKakaoMapsSdk } = await import("./kakao-maps-loader");
  expect(await loadKakaoMapsSdk()).toBe(true);expect(document.querySelectorAll("#kakao-maps-sdk")).toHaveLength(1);expect(vi.getTimerCount()).toBe(0);
});
