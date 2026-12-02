// FCM 토큰 저장 API

import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  apiErrorResponse,
  enforceSameOrigin,
  enforceRateLimit,
  readJsonBody,
  rateLimitResponse,
} from "@/lib/server/http";
import { getFirestore, nowTimestamp } from "@/lib/server/firestore";
import { readPushSubscriptionRevision } from "@/lib/push-subscription-revision";

const RATE_LIMIT = {
  limit: 30,
  windowMs: 60 * 60 * 1000,
};
const TOKEN_RATE_LIMIT = {
  limit: 5,
  windowMs: 60 * 60 * 1000,
};

export async function POST(req: NextRequest) {
  let rateLimitScope = "subscribe-ip";
  try {
    enforceSameOrigin(req);
    await enforceRateLimit(req, "notification-subscribe", RATE_LIMIT);
    const { fcm_token, subscription_revision } = await readJsonBody<{
      fcm_token?: unknown;
      subscription_revision?: unknown;
    }>(
      req,
      8 * 1024,
    );

    const revision = readPushSubscriptionRevision(subscription_revision);
    if (!isValidFcmToken(fcm_token) || (subscription_revision !== undefined && !revision)) {
      return NextResponse.json(
        { error: "올바른 FCM 토큰이 필요합니다" },
        { status: 400 },
      );
    }

    rateLimitScope = "subscribe-token-ip";
    await enforceRateLimit(
      req,
      `notification-token:${getTokenDocumentId(fcm_token)}`,
      TOKEN_RATE_LIMIT,
    );

    const db = getFirestore();
    const docId = getTokenDocumentId(fcm_token);
    const legacyDocId = getLegacyTokenDocumentId(fcm_token);

    const devices = db.collection("user_devices");
    const deviceRef = devices.doc(docId);
    const legacyRef = legacyDocId ? devices.doc(legacyDocId) : undefined;
    const saved = await db.runTransaction(async (transaction) => {
      const device = await transaction.get(deviceRef);
      const current = readPushSubscriptionRevision(device.get("subscription_revision"));
      if (current && (!revision || revision < current ||
        (revision === current && device.get("active") === false))) {
        return false;
      }
      const legacy = legacyRef && await transaction.get(legacyRef);
      if (legacy && legacy.get("fcm_token") === fcm_token) transaction.delete(legacy.ref);
      transaction.set(deviceRef, {
        fcm_token,
        created_at: nowTimestamp(),
        last_updated: nowTimestamp(),
        active: true,
        ...(revision && { subscription_revision: revision }),
      }, { merge: true });
      return true;
    });

    if (!saved) return NextResponse.json({ error: "이전 알림 등록입니다" }, { status: 409 });

    return NextResponse.json({
      success: true,
      message: "FCM 토큰이 저장되었습니다",
    });
  } catch (error) {
    const rateLimited = rateLimitResponse(error);
    if (rateLimited) {
      rateLimited.headers.set("X-RateLimit-Scope", rateLimitScope);
      return rateLimited;
    }

    return apiErrorResponse(error, "구독 처리 중 오류가 발생했습니다");
  }
}

export async function DELETE(req: NextRequest) {
  try {
    enforceSameOrigin(req);
    await enforceRateLimit(req, "notification-unsubscribe", RATE_LIMIT);
    const { fcm_token, subscription_revision } = await readJsonBody<{
      fcm_token?: unknown;
      subscription_revision?: unknown;
    }>(
      req,
      8 * 1024,
    );

    const revision = readPushSubscriptionRevision(subscription_revision);
    if (!isValidFcmToken(fcm_token) || (subscription_revision !== undefined && !revision)) {
      return NextResponse.json(
        { error: "올바른 FCM 토큰이 필요합니다" },
        { status: 400 },
      );
    }

    await enforceRateLimit(
      req,
      `notification-token:${getTokenDocumentId(fcm_token)}`,
      TOKEN_RATE_LIMIT,
    );

    const db = getFirestore();
    const devices = db.collection("user_devices");
    const deviceRef = devices.doc(getTokenDocumentId(fcm_token));
    const legacyId = getLegacyTokenDocumentId(fcm_token);
    const legacyRef = legacyId ? devices.doc(legacyId) : undefined;
    await db.runTransaction(async (transaction) => {
      const device = await transaction.get(deviceRef);
      const current = readPushSubscriptionRevision(device.get("subscription_revision"));
      if (current && (!revision || revision < current)) return;
      const legacy = legacyRef && await transaction.get(legacyRef);
      if (legacy && legacy.get("fcm_token") === fcm_token) transaction.delete(legacy.ref);

      if (revision) {
        // Fence an already-sent POST without retaining its token or sending to it.
        transaction.set(deviceRef, {
          active: false,
          subscription_revision: revision,
          last_updated: nowTimestamp(),
        });
      } else if (device.exists) {
        transaction.delete(deviceRef);
      }
    });

    return NextResponse.json({
      success: true,
      message: "FCM 토큰이 제거되었습니다",
    });
  } catch (error) {
    const rateLimited = rateLimitResponse(error);
    if (rateLimited) return rateLimited;

    return apiErrorResponse(error, "알림 구독 해제 중 오류가 발생했습니다");
  }
}

function isValidFcmToken(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim() === value &&
    value.length >= 20 &&
    value.length <= 4096
  );
}

function getTokenDocumentId(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function getLegacyTokenDocumentId(token: string) {
  const documentId = Buffer.from(token).toString("base64").slice(0, 20);
  return documentId.includes("/") ? null : documentId;
}
