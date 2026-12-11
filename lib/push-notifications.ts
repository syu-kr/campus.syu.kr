"use client";

import * as Sentry from "@sentry/nextjs";
import {
  nextPushSubscriptionRevision,
  readPushSubscriptionRevision,
} from "@/lib/push-subscription-revision";

export const FCM_TOKEN_KEY = "fcm_token";
const NOTIFICATION_PREFERENCE_KEY = "notification_preference";
const TOKEN_SYNC_KEY = "fcm_token_synced";
const TOKEN_RETRY_KEY = "fcm_token_retry";
const TOKEN_PENDING_KEY = "fcm_token_pending";
const TOKEN_PENDING_REVISION_KEY = "fcm_token_pending_revision";
const SUBSCRIPTION_REVISION_KEY = "fcm_subscription_revision";
const TOKEN_CLEANUP_KEY = "fcm_token_cleanup";
const DISABLED_REVISION_KEY = "notification_disabled_revision";
// Keep the server heartbeat below the cleanup job's minimum retention (7 days).
const TOKEN_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;
const MAX_RETRY_MS = 60 * 60 * 1000;
const FIREBASE_INIT_ERROR = "알림 서비스를 초기화하지 못했습니다.";
const FIREBASE_TOKEN_ERROR = "알림 토큰을 발급하지 못했습니다.";

type FirebaseInitPhase =
  | "messaging-import"
  | "support-check"
  | "firebase-app-import"
  | "messaging-instance";
type FirebaseInitFailure = "timeout" | "unsupported" | "sdk-error" | "missing-instance";

const firebaseInitErrorCodes = new Set([
  "app/bad-app-name",
  "app/duplicate-app",
  "app/no-app",
  "app/no-options",
  "auth/already-initialized",
  "auth/invalid-api-key",
  "auth/operation-not-supported-in-this-environment",
  "messaging/indexed-db-unsupported",
  "messaging/missing-app-config-values",
  "messaging/only-available-in-window",
  "messaging/unsupported-browser",
]);
const firebaseInitErrorTypes = new Set([
  "ChunkLoadError", "DOMException", "FirebaseError", "NetworkError",
  "SecurityError", "SyntaxError", "TypeError",
]);
const firebaseTokenErrorCodes = new Set([
  "messaging/only-available-in-window",
  "messaging/permission-blocked",
  "messaging/invalid-sw-registration",
  "messaging/token-subscribe-failed",
  "messaging/token-subscribe-no-token",
  "messaging/token-update-failed",
  "messaging/token-update-no-token",
  "installations/app-offline",
  "installations/installation-not-found",
  "installations/missing-app-config-values",
  "installations/not-registered",
  "installations/request-failed",
]);

export type NotificationPreference = "enabled" | "disabled";
export type PushNotificationStatus =
  | "requesting-permission"
  | "registering-service-worker"
  | "initializing-firebase"
  | "requesting-fcm-token"
  | "saving-fcm-token"
  | "enabled";
export type SubscriptionRateLimitScope = "subscribe-ip" | "subscribe-token-ip";

interface EnablePushNotificationOptions {
  onStatus?: (status: PushNotificationStatus) => void;
  trigger?: "automatic" | "manual";
}

interface PushRegistration {
  token: string;
  revision?: string;
}

interface PushCleanup {
  id: string;
  registrations: PushRegistration[];
  browserPending: boolean;
  retryAt?: number;
}

export class PushSubscriptionError extends Error {
  readonly code: "RATE_LIMITED" | "SUBSCRIBE_FAILED";

  constructor(
    readonly status: number,
    readonly retryAt?: number,
    readonly scope?: SubscriptionRateLimitScope,
    readonly fromCooldown = false,
  ) {
    super(
      status === 429
        ? "알림 요청이 많습니다. 잠시 후 다시 시도해주세요."
        : "알림 토큰을 저장하지 못했습니다.",
    );
    this.name = "PushSubscriptionError";
    this.code = status === 429 ? "RATE_LIMITED" : "SUBSCRIBE_FAILED";
  }
}

const operationQueues = {
  settings: Promise.resolve() as Promise<unknown>,
  browser: Promise.resolve() as Promise<unknown>,
};
let pendingEnable:
  | {
      trigger: "automatic" | "manual";
      disabledRevision: string | null;
      promise: Promise<string | null>;
    }
  | undefined;

function hasPushWebLocks() {
  return typeof navigator.locks?.request === "function";
}

function serializePushOperation<T>(operation: () => Promise<T>, scope: keyof typeof operationQueues = "settings"): Promise<T> {
  const result = operationQueues[scope].then(() => {
    if (hasPushWebLocks()) {
      const lockName = scope === "settings" ? "syu-push-notifications" : "syu-push-browser-mutation";
      return navigator.locks.request(lockName, operation);
    }
    // ponytail: without Web Locks, serialization is limited to this tab.
    return operation();
  });
  operationQueues[scope] = result.catch(() => {});
  return result;
}

export function getNotificationPreference(): NotificationPreference | null {
  try {
    const preference = localStorage.getItem(NOTIFICATION_PREFERENCE_KEY);
    return preference === "enabled" || preference === "disabled" ? preference : null;
  } catch { return null; }
}

export function setNotificationPreference(preference: NotificationPreference) {
  localStorage.setItem(NOTIFICATION_PREFERENCE_KEY, preference);
  if (preference === "disabled") {
    localStorage.setItem(DISABLED_REVISION_KEY, crypto.randomUUID());
  }
}

export function enablePushNotifications(
  options: EnablePushNotificationOptions = {},
): Promise<string | null> {
  const trigger = options.trigger ?? "manual";
  const disabledRevision = localStorage.getItem(DISABLED_REVISION_KEY);
  if (
    pendingEnable?.trigger === trigger &&
    pendingEnable.disabledRevision === disabledRevision
  ) {
    return pendingEnable.promise.then((token) => {
      if (token) options.onStatus?.("enabled");
      return token;
    });
  }

  // Start the browser prompt in the user's click, before waiting for a lock.
  const permissionRequest =
    trigger === "manual" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    Notification.permission === "default"
      ? requestNotificationPermission()
      : undefined;
  // A lock can outlive the permission timeout; consume rejection until it is awaited.
  void permissionRequest?.catch(() => {});
  const promise = serializePushOperation(() =>
    registerPushNotifications(
      options, trigger, disabledRevision, permissionRequest,
    ),
  );
  pendingEnable = { trigger, disabledRevision, promise };
  const clearPending = () => {
    if (pendingEnable?.promise === promise) pendingEnable = undefined;
  };
  void promise.then(clearPending, clearPending);
  return promise;
}

async function registerPushNotifications(
  options: EnablePushNotificationOptions,
  trigger: "automatic" | "manual",
  disabledRevision: string | null,
  permissionRequest?: Promise<NotificationPermission>,
): Promise<string | null> {
  const cancelled = () =>
    disabledRevision !== localStorage.getItem(DISABLED_REVISION_KEY) ||
    (trigger === "automatic" &&
      (getNotificationPreference() === "disabled" ||
        !("Notification" in window) ||
        Notification.permission !== "granted"));
  if (cancelled()) return null;

  let currentStatus: PushNotificationStatus = "requesting-permission";
  let permissionDeclined = false;
  let requestingFirebaseToken = false;
  let firebasePhase: FirebaseInitPhase | undefined;
  let firebasePhaseStart = 0;
  let firebaseFailure: FirebaseInitFailure = "sdk-error";
  let messagingFailure: { error: unknown } | undefined;
  const firebaseElapsedMs: Partial<Record<FirebaseInitPhase, number>> = {};
  const setFirebasePhase = (next?: FirebaseInitPhase) => {
    const now = performance.now();
    if (firebasePhase) firebaseElapsedMs[firebasePhase] = Math.round(now - firebasePhaseStart);
    firebasePhase = next;
    firebasePhaseStart = now;
  };
  const onFirebaseTimeout = () => { firebaseFailure = "timeout"; };
  const updateStatus = (status: PushNotificationStatus) => {
    currentStatus = status;
    options.onStatus?.(status);
  };

  try {
    if (!("serviceWorker" in navigator) || !("Notification" in window)) {
      throw new Error("이 브라우저에서는 알림을 지원하지 않습니다.");
    }

    updateStatus("requesting-permission");
    const permission = await (permissionRequest ?? requestNotificationPermission());
    if (cancelled()) return null;
    if (permission !== "granted") {
      setNotificationPreference("disabled");
      permissionDeclined = true;
      throw new Error(
        permission === "denied"
          ? "브라우저에서 알림 권한이 차단되었습니다."
          : "브라우저 알림 권한이 허용되지 않았습니다.",
      );
    }

    updateStatus("registering-service-worker");
    const swRegistration = await withPushTimeout(
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }),
      "알림 서비스 워커 준비 시간이 초과되었습니다. 페이지를 새로고침한 뒤 다시 시도해주세요.",
    );
    await waitForServiceWorkerReady();
    if (cancelled()) return null;
    const cleanup = readPushCleanup();
    if (cleanup?.browserPending && hasPushWebLocks()) {
      await withPushTimeout(removeBrowserPushSubscription(cleanup.id), "브라우저의 알림 구독을 해제하지 못했습니다.");
    }
    if (cancelled()) return null;

    updateStatus("initializing-firebase");
    setFirebasePhase("messaging-import");
    const { getToken, isSupported } = await withPushTimeout(
      import("firebase/messaging"),
      FIREBASE_INIT_ERROR,
      onFirebaseTimeout,
    );
    setFirebasePhase("support-check");
    if (!(await withPushTimeout(isSupported(), FIREBASE_INIT_ERROR, onFirebaseTimeout))) {
      firebaseFailure = "unsupported";
      throw new Error("이 브라우저에서는 Firebase 알림을 지원하지 않습니다.");
    }

    setFirebasePhase("firebase-app-import");
    const firebase = await withPushTimeout(
      import("@/lib/firebase"),
      FIREBASE_INIT_ERROR,
      onFirebaseTimeout,
    );

    setFirebasePhase("messaging-instance");
    const { messaging, setupForegroundNotifications } = firebase;
    if (!messaging) {
      messagingFailure = firebase.messagingInitializationFailure;
      if (!messagingFailure) firebaseFailure = "missing-instance";
      throw new Error(FIREBASE_INIT_ERROR);
    }

    setupForegroundNotifications(() => getNotificationPreference() !== "disabled");
    setFirebasePhase();

    const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
    if (!vapidKey) {
      throw new Error("Firebase VAPID 키가 설정되지 않았습니다.");
    }

    updateStatus("requesting-fcm-token");
    requestingFirebaseToken = true;
    const token = await withPushTimeout(
      // The mutating SDK call can outlive its UI timeout. Keep its actual
      // settlement ahead of any later unsubscribe or replacement registration.
      serializePushOperation(
        () => cancelled() ? Promise.resolve(null) : getToken(messaging, { serviceWorkerRegistration: swRegistration, vapidKey }),
        "browser",
      ),
      FIREBASE_TOKEN_ERROR,
    );
    requestingFirebaseToken = false;

    if (!token) {
      if (cancelled()) return null;
      throw new Error(FIREBASE_TOKEN_ERROR);
    }
    if (Notification.permission !== "granted") {
      await unregisterPushNotifications(beginPushOptOut());
      return null;
    }
    if (cancelled()) return null;

    const now = Date.now();
    const synced = readStoredObject(TOKEN_SYNC_KEY);
    const recentlySynced =
      synced.token === token &&
      localStorage.getItem(FCM_TOKEN_KEY) === token &&
      typeof synced.savedAt === "number" &&
      Number.isFinite(synced.savedAt) &&
      synced.savedAt > 0 &&
      synced.savedAt <= now &&
      now - synced.savedAt < TOKEN_SYNC_INTERVAL_MS;

    if (!recentlySynced) {
      updateStatus("saving-fcm-token");
      checkSubscriptionCooldown(token);

      // Keep an uncertain write available to opt-out without marking it subscribed.
      const previousPendingToken = localStorage.getItem(TOKEN_PENDING_KEY);
      const previousPendingRevision = localStorage.getItem(TOKEN_PENDING_REVISION_KEY);
      const previousRevision = localStorage.getItem(SUBSCRIPTION_REVISION_KEY);
      const activeRevision = getNotificationPreference() === "enabled" &&
        readPushSubscriptionRevision(previousRevision);
      const revision = activeRevision || nextPushSubscriptionRevision(previousRevision);
      localStorage.setItem(SUBSCRIPTION_REVISION_KEY, revision);
      localStorage.setItem(TOKEN_PENDING_KEY, token);
      localStorage.setItem(TOKEN_PENDING_REVISION_KEY, revision);
      const hasThisPendingWrite = () =>
        localStorage.getItem(TOKEN_PENDING_KEY) === token &&
        localStorage.getItem(TOKEN_PENDING_REVISION_KEY) === revision;
      let response: Response;
      let hasUncertainWrite = false;
      try {
        response = await requestPushSubscription("POST", { token, revision });
      } catch (error) {
        if (
          trigger !== "automatic" ||
          !(error instanceof TypeError) ||
          !navigator.onLine ||
          document.visibilityState !== "visible"
        ) {
          throw error;
        }
        hasUncertainWrite = true;
        await new Promise((resolve) => window.setTimeout(resolve, 5000));
        if ("Notification" in window && Notification.permission !== "granted") {
          await unregisterPushNotifications(beginPushOptOut());
          return null;
        }
        if (cancelled()) return null;
        if (!navigator.onLine || document.visibilityState !== "visible") throw error;
        checkSubscriptionCooldown(token);
        response = await requestPushSubscription("POST", { token, revision });
      }

      if (!response.ok) {
        // A rejected retry does not rule out the earlier POST having reached the server.
        if (response.status >= 400 && response.status < 500 && !hasUncertainWrite && hasThisPendingWrite()) {
          storeOptionalString(TOKEN_PENDING_KEY, previousPendingToken);
          storeOptionalString(TOKEN_PENDING_REVISION_KEY, previousPendingRevision);
        }
        if (cancelled()) return null;
        if (response.status === 429) {
          const scope =
            response.headers.get("X-RateLimit-Scope") === "subscribe-ip"
              ? "subscribe-ip"
              : "subscribe-token-ip";
          const retryAt = readRetryAt(response);
          localStorage.setItem(
            TOKEN_RETRY_KEY,
            JSON.stringify({ token, scope, retryAt }),
          );
          throw new PushSubscriptionError(429, retryAt, scope);
        }
        throw new PushSubscriptionError(response.status);
      }

      if (Notification.permission !== "granted") {
        await unregisterPushNotifications(beginPushOptOut());
        return null;
      }
      if (cancelled()) return null;
      if (!hasThisPendingWrite()) return null;
      localStorage.setItem(FCM_TOKEN_KEY, token);
      localStorage.removeItem(TOKEN_PENDING_KEY);
      localStorage.removeItem(TOKEN_PENDING_REVISION_KEY);
      localStorage.setItem(
        TOKEN_SYNC_KEY,
        JSON.stringify({ token, revision, savedAt: Date.now() }),
      );
      localStorage.removeItem(TOKEN_RETRY_KEY);
    }

    setNotificationPreference("enabled");
    if (trigger === "manual" && cleanup?.browserPending) {
      updatePushCleanup(cleanup.id, (current) => ({ ...current, browserPending: false }));
    }
    updateStatus("enabled");
    return token;
  } catch (error) {
    if (!permissionDeclined && !(error instanceof PushSubscriptionError && error.fromCooldown)) {
      const phase = firebasePhase;
      if (phase) setFirebasePhase();
      const original = phase && firebaseFailure === "sdk-error"
        ? describeFirebaseInitError(messagingFailure ? messagingFailure.error : error)
        : undefined;
      const rawCode = phase ? original?.code : readErrorCode(error);
      const errorCode = requestingFirebaseToken && rawCode && !firebaseTokenErrorCodes.has(rawCode)
        ? undefined : rawCode;
      const telemetryMessage = original ? FIREBASE_INIT_ERROR : requestingFirebaseToken ? FIREBASE_TOKEN_ERROR : undefined;
      // Sentry follows Error.cause, so keep the raw SDK exception out of the event.
      Sentry.captureException(telemetryMessage ? new Error(telemetryMessage) : error, {
        tags: {
          feature: "push-notifications",
          step: currentStatus,
          trigger,
          permission:
            "Notification" in window ? Notification.permission : "unsupported",
          ...(phase && { firebase_phase: phase, firebase_failure: firebaseFailure }),
          ...(!phase && error instanceof PushSubscriptionError
            ? {
                http_status: String(error.status),
                error_code: error.code,
                ...(error.scope ? { rate_limit_scope: error.scope } : {}),
              }
            : errorCode
              ? { firebase_error_code: errorCode }
              : {}),
        },
        ...(requestingFirebaseToken && errorCode && {
          // Redacted token errors share a stack and message, and Dedupe ignores tags.
          fingerprint: ["{{ default }}", "requesting-fcm-token", errorCode],
        }),
        ...(phase && {
          // Dedupe ignores tags, so include the sanitized SDK identity.
          fingerprint: ["{{ default }}", phase, firebaseFailure, ...(original ? [original.code ?? original.type] : [])],
          contexts: {
            push_initialization: {
              elapsed_ms: firebaseElapsedMs,
              online: navigator.onLine,
              visibility: document.visibilityState,
              web_locks: hasPushWebLocks(),
              ...(original && { original_error_type: original.type }),
            },
          },
        }),
      });
    }
    throw error;
  }
}

function checkSubscriptionCooldown(token: string) {
  const now = Date.now();
  const retry = readStoredObject(TOKEN_RETRY_KEY);
  if (
    (retry.scope === "subscribe-ip" || retry.token === token) &&
    typeof retry.retryAt === "number" &&
    Number.isFinite(retry.retryAt) &&
    retry.retryAt > now &&
    retry.retryAt <= now + MAX_RETRY_MS
  ) {
    throw new PushSubscriptionError(
      429,
      retry.retryAt,
      retry.scope === "subscribe-ip" ? "subscribe-ip" : "subscribe-token-ip",
      true,
    );
  }
}

function readStoredObject(key: string): Record<string, unknown> {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

function readRetryAt(response: Response): number {
  const now = Date.now();
  const header = response.headers.get("Retry-After")?.trim();
  const delay = header
    ? /^\d+$/.test(header)
      ? Number(header) * 1000
      : Date.parse(header) - now
    : NaN;
  return (
    now +
    Math.min(
      MAX_RETRY_MS,
      Number.isFinite(delay) && delay >= 0 ? Math.max(1000, delay) : 60000,
    )
  );
}

function readErrorCode(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return null;
  return typeof error.code === "string" ? error.code : null;
}

function describeFirebaseInitError(error: unknown): { type: string; code?: string } {
  try {
    const isError = error instanceof Error;
    const name = isError ? error.name : undefined;
    const code = readErrorCode(error);
    return {
      type: name && firebaseInitErrorTypes.has(name) ? name : isError ? "Error" : typeof error,
      code: code && firebaseInitErrorCodes.has(code) ? code : undefined,
    };
  } catch {
    return { type: "unknown" };
  }
}

async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (Notification.permission !== "default") return Notification.permission;
  return withPushTimeout(
    Notification.requestPermission(),
    "브라우저가 알림 권한 요청창을 표시하지 않았습니다. 브라우저 설정에서 알림을 허용한 뒤 다시 시도해주세요.",
  );
}

export function disablePushNotifications(): Promise<void> {
  pendingEnable = undefined;
  const id = beginPushOptOut();
  return serializePushOperation(() => unregisterPushNotifications(id));
}

export function retryPushUnsubscription(): Promise<void> {
  const id = readPushCleanup()?.id;
  if (!id) return Promise.resolve();
  return serializePushOperation(() => unregisterPushNotifications(id));
}

export function getPendingPushUnsubscription() {
  const cleanup = readPushCleanup();
  if (!cleanup) return undefined;
  const browserDeferred = cleanup.browserPending && !hasPushWebLocks();
  return {
    browserDeferred,
    canRetry: cleanup.registrations.length > 0 || !browserDeferred,
    retryAt: cleanup.retryAt,
  };
}

function readPushCleanup(): PushCleanup | undefined {
  const value = readStoredObject(TOKEN_CLEANUP_KEY);
  if (typeof value.id !== "string" || !Array.isArray(value.registrations)) return;
  const registrations = value.registrations.flatMap((item: Partial<PushRegistration> | null) =>
    typeof item?.token === "string" && item.token
      ? [{ token: item.token, revision: readPushSubscriptionRevision(item.revision) }]
      : [],
  );
  if (!registrations.length && value.browserPending !== true) return;
  const now = Date.now();
  const retryAt = registrations.length > 0 && typeof value.retryAt === "number" &&
    value.retryAt > now && value.retryAt <= now + MAX_RETRY_MS ? value.retryAt : undefined;
  return { id: value.id, registrations, browserPending: value.browserPending === true, retryAt };
}

function storeOptionalString(key: string, value: string | null) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
}

function beginPushOptOut() {
  setNotificationPreference("disabled");
  const id = localStorage.getItem(DISABLED_REVISION_KEY) ?? crypto.randomUUID();
  const previous = readPushCleanup();
  const active = localStorage.getItem(FCM_TOKEN_KEY);
  const pending = localStorage.getItem(TOKEN_PENDING_KEY);
  const synced = readStoredObject(TOKEN_SYNC_KEY);
  const registrations = new Map(previous?.registrations.map((item) =>
    [item.token, item] as const,
  ));
  if (active) registrations.set(active, {
    token: active,
    revision: synced.token === active ? readPushSubscriptionRevision(synced.revision) : undefined,
  });
  if (pending) registrations.set(pending, {
    token: pending,
    revision: readPushSubscriptionRevision(localStorage.getItem(TOKEN_PENDING_REVISION_KEY)),
  });
  localStorage.setItem(TOKEN_CLEANUP_KEY, JSON.stringify({
    id,
    registrations: [...registrations.values()],
    browserPending: true,
    retryAt: previous?.retryAt,
  }));
  localStorage.removeItem(FCM_TOKEN_KEY);
  localStorage.removeItem(TOKEN_SYNC_KEY);
  localStorage.removeItem(TOKEN_RETRY_KEY);
  localStorage.removeItem(TOKEN_PENDING_KEY);
  localStorage.removeItem(TOKEN_PENDING_REVISION_KEY);
  return id;
}

function updatePushCleanup(id: string, update: (cleanup: PushCleanup) => PushCleanup) {
  const current = readPushCleanup();
  if (current?.id !== id) return;
  const next = update(current);
  if (next.registrations.length || next.browserPending) {
    localStorage.setItem(TOKEN_CLEANUP_KEY, JSON.stringify(next));
  } else {
    localStorage.removeItem(TOKEN_CLEANUP_KEY);
  }
}

async function removeBrowserPushSubscription(id: string): Promise<void> {
  if (!hasPushWebLocks()) return;
  return serializePushOperation(async () => {
    const pending = () => {
      const cleanup = readPushCleanup();
      return cleanup?.id === id && cleanup.browserPending;
    };
    if (!pending()) return;
    const registration = await navigator.serviceWorker?.getRegistration("/");
    const worker = registration?.active ?? registration?.waiting ?? registration?.installing;
    const subscription = registration && worker &&
      new URL(worker.scriptURL).pathname === "/sw.js"
      ? await registration.pushManager.getSubscription()
      : null;
    if (!pending()) return;

    // Firebase revocation reads the current subscription after network I/O.
    // Unsubscribe this object instead so a late completion cannot target a replacement.
    if (subscription && !await subscription.unsubscribe()) {
      throw new Error("브라우저의 알림 구독을 해제하지 못했습니다.");
    }
    updatePushCleanup(id, (cleanup) => ({ ...cleanup, browserPending: false }));
  }, "browser");
}

async function unregisterPushNotifications(id: string): Promise<void> {
  const cleanup = readPushCleanup();
  if (cleanup?.id !== id) return;
  const browser = withPushTimeout(
    removeBrowserPushSubscription(id),
    "브라우저의 알림 구독을 해제하지 못했습니다.",
  ).catch(() => {});
  for (const registration of cleanup.registrations) {
    const current = readPushCleanup();
    if (current?.id !== id) return;
    if (current.retryAt !== undefined) break;
    const response = await requestPushSubscription("DELETE", registration).catch(() => null);
    if (response?.ok) {
      updatePushCleanup(id, (current) => ({
        ...current,
        registrations: current.registrations.filter(({ token }) => token !== registration.token),
      }));
    } else if (response?.status === 429) {
      const retryAt = readRetryAt(response);
      updatePushCleanup(id, (current) => ({ ...current, retryAt }));
      break;
    }
  }
  await browser;
  const remaining = readPushCleanup();
  if (remaining?.id !== id) return;
  if (remaining.retryAt !== undefined) {
    throw new PushSubscriptionError(429, remaining.retryAt, undefined, cleanup.retryAt !== undefined);
  }
  if (remaining.registrations.length) throw new Error("서버의 알림 토큰을 제거하지 못했습니다.");
  if (remaining.browserPending && hasPushWebLocks()) {
    throw new Error("브라우저의 알림 구독을 해제하지 못했습니다.");
  }
}

async function waitForServiceWorkerReady() {
  return withPushTimeout(
    navigator.serviceWorker.ready,
    "알림 서비스 워커 준비 시간이 초과되었습니다. 페이지를 새로고침한 뒤 다시 시도해주세요.",
  );
}

async function requestPushSubscription(method: "POST" | "DELETE", { token, revision }: PushRegistration) {
  const controller = new AbortController();
  return withPushTimeout(
    fetch("/api/notifications/subscribe", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fcm_token: token, ...(revision && { subscription_revision: revision }) }),
      signal: controller.signal,
    }),
    "알림 서버 응답 시간이 초과되었습니다.",
    () => controller.abort(),
  );
}

async function withPushTimeout<T>(
  operation: Promise<T>,
  message: string,
  onTimeout?: () => void,
): Promise<T> {
  let timeoutId: number | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timeoutId = window.setTimeout(() => {
          reject(new Error(message));
          onTimeout?.();
        }, 10000);
      }),
    ]);
  } finally {
    if (timeoutId !== undefined) window.clearTimeout(timeoutId);
  }
}
