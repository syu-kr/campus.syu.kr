import { beforeEach, describe, expect, it, vi } from "vitest";

const sendEachForMulticast = vi.fn();

vi.mock("firebase-admin/messaging", () => ({
  getMessaging: () => ({ sendEachForMulticast }),
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  initializeFirebaseAdmin: () => ({}),
}));

import { sendFCMMessage } from "./firebaseMessaging";

describe("sendFCMMessage", () => {
  beforeEach(() => {
    sendEachForMulticast.mockReset();
  });

  it("stops at the exact cutoff, preserving the finished batch and unsent count", async () => {
    const deadline = Date.parse("2026-12-07T08:30:00+09:00");
    const clock = vi.spyOn(Date, "now").mockReturnValue(deadline - 500);
    try {
      const tokens = Array.from({ length: 501 }, (_, index) => `token-${index}`);
      sendEachForMulticast.mockResolvedValueOnce({
        successCount: 500, failureCount: 0, responses: tokens.slice(0, 500).map(() => ({ success: true })),
      });
      const checkpoint = vi.fn(async () => { clock.mockReturnValue(deadline); });
      await expect(sendFCMMessage(tokens, "title", "body", undefined, checkpoint, deadline)).resolves.toEqual({
        successCount: 500, failureCount: 0, invalidTokens: [], unsentCount: 1,
      });
      expect(sendEachForMulticast).toHaveBeenCalledOnce();
      expect(checkpoint).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ batchIndex: 0, tokensCount: 500 }));
    } finally {
      clock.mockRestore();
    }
  });

  it("checkpoints each 500-token batch without storing token values", async () => {
    sendEachForMulticast
      .mockResolvedValueOnce({
        successCount: 499,
        failureCount: 1,
        responses: Array.from({ length: 500 }, (_, index) =>
          index === 0
            ? {
                success: false,
                error: { code: "messaging/registration-token-not-registered" },
              }
            : { success: true },
        ),
      })
      .mockResolvedValueOnce({
        successCount: 1,
        failureCount: 0,
        responses: [{ success: true }],
      });
    const onBatchComplete = vi.fn(async () => undefined);
    const tokens = Array.from({ length: 501 }, (_, index) => `token-${index}`);

    const result = await sendFCMMessage(
      tokens,
      "title",
      "body",
      undefined,
      onBatchComplete,
    );

    expect(result).toEqual({
      successCount: 500,
      failureCount: 1,
      invalidTokens: ["token-0"],
    });
    expect(onBatchComplete).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        batchIndex: 0,
        tokensCount: 500,
        successCount: 499,
        failureCount: 1,
      }),
    );
    expect(onBatchComplete).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ batchIndex: 1, tokensCount: 1 }),
    );
  });
});
