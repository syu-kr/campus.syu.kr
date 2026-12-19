import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runDailyNotificationJob } from "./send-daily-notification";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("uses the selected public data backend and bucket for notification statistics", () => {
  const workflow = readFileSync(".github/workflows/daily-announcement-notification.yml", "utf8");
  const delivery = workflow.split(/\r?\n      - name:/).find(step => step.includes("run: npm run send-daily-notification"));
  expect(delivery).toBeDefined();
  for (const name of ["PUBLIC_DATA_BACKEND", "PUBLIC_DATA_STORAGE_BUCKET", "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET"]) {
    expect(delivery).toContain(name + ": ${{ vars." + name + " }}");
  }
  expect(delivery).toContain("FIREBASE_SERVICE_ACCOUNT: ${{ secrets.FIREBASE_SERVICE_ACCOUNT }}");
});

describe("daily notification dry-run", () => {
  it("generates copy without sending FCM or writing Firestore", async () => {
    const stats = [
      {
        category: "academic",
        count: 1,
        titles: ["수강 신청 안내"],
        items: [
          {
            category: "academic",
            title: "수강 신청 안내",
            date: "2026-08-18",
          },
        ],
      },
    ];
    const send = vi.fn();
    const logRecord = vi.fn();
    const buildCopy = vi.fn().mockResolvedValue({
      copy: { title: "새 공지", body: "수강 신청 안내를 확인하세요." },
      source: "openai",
      model: "gpt-5.6-luna",
      promptVersion: "push-notification-v1",
      reason: null,
    });

    const result = await runDailyNotificationJob({
      now: new Date("2026-08-19T00:00:00.000Z"),
      dryRun: true,
      getStats: vi.fn().mockResolvedValue(stats),
      buildCopy,
      send,
      logRecord,
    });

    expect(result.dryRun).toBe(true);
    expect(buildCopy).toHaveBeenCalledOnce();
    expect(send).not.toHaveBeenCalled();
    expect(logRecord).not.toHaveBeenCalled();
  });
});

describe("daily notification delivery results", () => {
  const stats = [{ category: "academic", count: 1, titles: ["Fixture notice"] }];
  const copy = {
    copy: { title: "Fixture summary", body: "Fixture notice" },
    source: "fallback" as const,
    model: null,
    promptVersion: "push-notification-v1",
    reason: "disabled",
  };

  function deliveryOptions(logRecord: () => Promise<void>) {
    vi.stubEnv("API_URL", "https://fixture.invalid");
    vi.stubEnv("PUSH_API_KEY", "fixture-api-key");
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    return {
      now: new Date("2026-10-04T00:00:00Z"),
      dryRun: false,
      getStats: vi.fn().mockResolvedValue(stats),
      buildCopy: vi.fn().mockResolvedValue(copy),
      logRecord,
    };
  }

  it("aborts the POST after its 120-second deadline without retrying or recording success", async () => {
    const controller = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    const fetchMock = vi.fn(async (_url, options: RequestInit) =>
      new Promise((_, reject) => {
        options.signal?.addEventListener("abort", () => reject(options.signal?.reason));
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const logRecord = vi.fn(async () => undefined);
    const result = runDailyNotificationJob(deliveryOptions(logRecord)).catch((error) => error);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(timeout).toHaveBeenCalledWith(120_000);
    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
    controller.abort(new DOMException("Fixture timeout", "TimeoutError"));

    expect(await result).toMatchObject({ name: "TimeoutError" });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(logRecord).not.toHaveBeenCalled();
  });

  it("propagates a failed API response without retrying or recording success", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("Fixture failure", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const logRecord = vi.fn(async () => undefined);

    await expect(runDailyNotificationJob(deliveryOptions(logRecord)))
      .rejects.toThrow("API 응답: 503");

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(logRecord).not.toHaveBeenCalled();
  });

  it.each([
    { success: false, data: { tokensCount: 2, successCount: 2, failureCount: 0 } },
    { success: true },
    { success: true, data: { tokensCount: 2, successCount: 1, failureCount: 1 } },
    { success: true, data: { tokensCount: 2, successCount: 1, failureCount: 0 } },
    { success: true, data: { tokensCount: "2", successCount: 2, failureCount: 0 } },
    { success: true, data: { tokensCount: 2.5, successCount: 2.5, failureCount: 0 } },
    { success: true, data: { tokensCount: -1, successCount: -1, failureCount: 0 } },
  ])("does not record success for an invalid or incomplete HTTP 200 response: %j", async result => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(result));
    vi.stubGlobal("fetch", fetchMock);
    const logRecord = vi.fn(async () => undefined);

    await expect(runDailyNotificationJob(deliveryOptions(logRecord))).rejects.toThrow("전체 처리 완료를 확인하지 못했습니다");

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(logRecord).not.toHaveBeenCalled();
    expect(console.log).not.toHaveBeenCalledWith("✅ 알림 발송 성공:", expect.anything());
    expect(console.log).not.toHaveBeenCalledWith(expect.stringMatching(/^   - (전체 토큰|성공|실패):/));
  });

  it.each([
    { success: true, data: { tokensCount: 2, successCount: 2, failureCount: 0 } },
    { success: true, data: { tokensCount: 0, successCount: 0, failureCount: 0 } },
    { success: true, alreadyProcessed: true, data: { tokensCount: 2, successCount: 2, failureCount: 0 } },
  ])("records a fully accepted response: %j", async result => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(result));
    vi.stubGlobal("fetch", fetchMock);
    const logRecord = vi.fn(async () => undefined);

    await expect(runDailyNotificationJob(deliveryOptions(logRecord))).resolves.toMatchObject({ dryRun: false });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(logRecord).toHaveBeenCalledOnce();
    expect(console.log).toHaveBeenCalledWith("✅ 알림 발송 성공:", JSON.stringify(result, null, 2));
    expect(console.log).toHaveBeenCalledWith(`   - 전체 토큰: ${result.data.tokensCount}`);
    expect(console.log).toHaveBeenCalledWith(`   - 성공: ${result.data.successCount}`);
    expect(console.log).toHaveBeenCalledWith(`   - 실패: ${result.data.failureCount}`);
  });
});
