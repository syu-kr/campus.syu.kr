import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  enforceRateLimit,
  getFirestore,
  getDocument,
  documents,
  writeToken,
  deleteTokenDocument,
} = vi.hoisted(() => {
  const documents = new Map<string, Record<string, unknown>>();
  const writeToken = vi.fn((ref: { id: string }, data: Record<string, unknown>, options?: { merge: boolean }) => {
    documents.set(ref.id, options?.merge ? { ...documents.get(ref.id), ...data } : data);
  });
  const deleteTokenDocument = vi.fn((ref: { id: string }) => { documents.delete(ref.id); });
  const getDocument = vi.fn((id: string) => ({ id }));
  return {
    enforceRateLimit: vi.fn(),
    getFirestore: vi.fn(() => ({
      collection: () => ({ doc: getDocument }),
      runTransaction: async (operation: (transaction: unknown) => Promise<unknown>) => operation({
        get: async (ref: { id: string }) => ({
          ref, exists: documents.has(ref.id), get: (field: string) => documents.get(ref.id)?.[field],
        }),
        set: writeToken,
        delete: deleteTokenDocument,
      }),
    })),
    getDocument,
    documents,
    writeToken,
    deleteTokenDocument,
  };
});

vi.mock("@/lib/server/http", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/server/http")>()),
  enforceRateLimit,
}));
vi.mock("@/lib/server/firestore", () => ({
  getFirestore,
  nowTimestamp: () => "test-timestamp",
}));

import { ApiError } from "@/lib/server/http";
import { DELETE, POST } from "./route";

const TOKEN = "test-fcm-token-long-enough-for-subscription";
const TOKEN_HASH = createHash("sha256").update(TOKEN).digest("hex");
const LEGACY_ID = Buffer.from(TOKEN).toString("base64").slice(0, 20);
const REVISION_A = "1791115200000:11000000-0000-4000-8000-000000000000";
const REVISION_B = "1791115200001:22000000-0000-4000-8000-000000000000";
const IP = "192.0.2.42";
const rateLimitError = () =>
  new ApiError("요청이 많습니다. 17초 후 다시 시도해주세요.", 429, undefined, "RATE_LIMITED");

function request(method = "POST", token = TOKEN, revision?: string) {
  return new NextRequest("https://campus.syu.kr/api/notifications/subscribe", {
    method,
    headers: {
      "Content-Type": "application/json",
      Origin: "https://campus.syu.kr",
      "x-vercel-forwarded-for": IP,
    },
    body: JSON.stringify({ fcm_token: token, subscription_revision: revision }),
  });
}

describe("notification subscription rate-limit diagnostics", () => {
  beforeEach(() => {
    enforceRateLimit.mockReset().mockResolvedValue(undefined);
    getFirestore.mockClear();
    getDocument.mockClear();
    documents.clear();
    writeToken.mockClear();
    deleteTokenDocument.mockClear();
  });

  it.each([
    ["notification-subscribe", "subscribe-ip"],
    ["notification-token:" + TOKEN_HASH, "subscribe-token-ip"],
  ])("labels the rejecting %s limit without exposing identities", async (blockingKey, expectedScope) => {
    enforceRateLimit.mockImplementation(async (_req, key) => {
      if (key === blockingKey) throw rateLimitError();
    });

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(429);
    expect(response.headers.get("X-RateLimit-Scope")).toBe(expectedScope);
    expect(response.headers.get("Retry-After")).toBe("17");
    expect(body).toEqual({
      error: "요청이 많습니다. 17초 후 다시 시도해주세요.",
      code: "RATE_LIMITED",
    });
    const diagnostics = JSON.stringify({
      headers: Object.fromEntries(response.headers),
      body,
    });
    expect(diagnostics).not.toContain(TOKEN);
    expect(diagnostics).not.toContain(TOKEN_HASH);
    expect(diagnostics).not.toContain(IP);
    expect(getFirestore).not.toHaveBeenCalled();
    expect(writeToken).not.toHaveBeenCalled();
  });

  it("preserves the existing limit keys, limits, and successful token writes", async () => {
    documents.set(LEGACY_ID, { fcm_token: TOKEN });
    const req = request();
    const response = await POST(req);

    expect(response.status).toBe(200);
    expect(response.headers.get("X-RateLimit-Scope")).toBeNull();
    expect(await response.json()).toEqual({
      success: true,
      message: "FCM 토큰이 저장되었습니다",
    });
    expect(enforceRateLimit).toHaveBeenNthCalledWith(1, req, "notification-subscribe", {
      limit: 30,
      windowMs: 60 * 60 * 1000,
    });
    expect(enforceRateLimit).toHaveBeenNthCalledWith(2, req, "notification-token:" + TOKEN_HASH, {
      limit: 5,
      windowMs: 60 * 60 * 1000,
    });
    expect(getDocument).toHaveBeenCalledWith(TOKEN_HASH);
    expect(writeToken).toHaveBeenCalledWith(
      { id: TOKEN_HASH },
      {
        fcm_token: TOKEN,
        created_at: "test-timestamp",
        last_updated: "test-timestamp",
        active: true,
      },
      { merge: true },
    );
    expect(deleteTokenDocument).toHaveBeenCalledOnce();
  });

  it("cannot delete a newer same-token registration with a late or legacy DELETE", async () => {
    expect((await POST(request("POST", TOKEN, REVISION_A))).status).toBe(200);
    expect((await POST(request("POST", TOKEN, REVISION_B))).status).toBe(200);
    expect((await DELETE(request("DELETE", TOKEN, REVISION_A))).status).toBe(200);
    expect((await DELETE(request("DELETE"))).status).toBe(200);
    expect(documents.get(TOKEN_HASH)).toMatchObject({
      fcm_token: TOKEN,
      active: true,
      subscription_revision: REVISION_B,
    });
  });

  it("fences a late POST even if the earlier DELETE arrives before any active row", async () => {
    expect((await DELETE(request("DELETE", TOKEN, REVISION_A))).status).toBe(200);
    expect(documents.get(TOKEN_HASH)).toEqual({
      active: false,
      subscription_revision: REVISION_A,
      last_updated: "test-timestamp",
    });
    expect((await POST(request("POST", TOKEN, REVISION_A))).status).toBe(409);
    expect((await POST(request("POST", TOKEN, REVISION_B))).status).toBe(200);
    expect(documents.get(TOKEN_HASH)).toMatchObject({ fcm_token: TOKEN, active: true });
  });

  it("still deletes old-format rows without erasing a different token's legacy prefix collision", async () => {
    const different = TOKEN + "-different";
    documents.set(LEGACY_ID, { fcm_token: different, active: true });
    documents.set(TOKEN_HASH, { fcm_token: TOKEN, active: true });
    expect((await DELETE(request("DELETE"))).status).toBe(200);
    expect(documents.get(TOKEN_HASH)).toBeUndefined();
    expect(documents.get(LEGACY_ID)?.fcm_token).toBe(different);
  });

  it("does not attach a rate-limit scope to token validation errors", async () => {
    const response = await POST(request("POST", "short"));

    expect(response.status).toBe(400);
    expect(response.headers.get("X-RateLimit-Scope")).toBeNull();
    expect(getFirestore).not.toHaveBeenCalled();
    expect(enforceRateLimit).toHaveBeenCalledOnce();
  });

  it("keeps the DELETE rate-limit response unchanged", async () => {
    enforceRateLimit.mockRejectedValue(rateLimitError());

    const response = await DELETE(request("DELETE"));

    expect(response.status).toBe(429);
    expect(response.headers.get("X-RateLimit-Scope")).toBeNull();
    expect(response.headers.get("Retry-After")).toBe("17");
    expect(await response.json()).toEqual({
      error: "요청이 많습니다. 17초 후 다시 시도해주세요.",
      code: "RATE_LIMITED",
    });
    expect(getFirestore).not.toHaveBeenCalled();
  });
});
