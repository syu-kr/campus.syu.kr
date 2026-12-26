import { localizePath, type Locale } from "@/lib/i18n";
import type { RoommateText } from "@/lib/i18n/roommates";

export const ROOMMATE_QUERY_KEY = ["roommates"] as const;
export const ROOMMATE_CLEAR_EVENT = "roommates:clear";
export const ROOMMATE_CHANNEL = "syu-roommates-session";
export const ROOMMATE_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const EMAIL_KEY = "syu-roommates-pending-email";
const EMAIL_COOLDOWNS_KEY = "syu-roommates-email-cooldowns";
const EMAIL_TTL = 24 * 60 * 60 * 1000;
export interface PendingEmail { email: string; remember: boolean; next: string; savedAt: number }

function clearEmailCooldowns() {
  try { sessionStorage.removeItem(EMAIL_COOLDOWNS_KEY); } catch { /* Storage can be unavailable. */ }
}

export function readEmailCooldowns(now = Date.now()): Record<string, number> {
  try {
    const raw = sessionStorage.getItem(EMAIL_COOLDOWNS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      clearEmailCooldowns();
      return {};
    }
    const active: Record<string, number> = {};
    let pruned = false;
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const normalized = key.trim().toLowerCase();
      if (normalized && typeof value === "number" && Number.isFinite(value) && value > now && value <= now + EMAIL_TTL) {
        active[normalized] = Math.max(active[normalized] ?? 0, value);
        if (normalized !== key) pruned = true;
      } else {
        pruned = true;
      }
    }
    if (Object.keys(active).length === 0) clearEmailCooldowns();
    else if (pruned) sessionStorage.setItem(EMAIL_COOLDOWNS_KEY, JSON.stringify(active));
    return active;
  } catch {
    clearEmailCooldowns();
    return {};
  }
}

export function saveEmailCooldown(email: string, until: number, now = Date.now()): { now: number; until: number } | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !Number.isFinite(until) || until <= now || until > now + EMAIL_TTL) return null;
  try {
    const active = readEmailCooldowns(now);
    active[normalized] = Math.max(active[normalized] ?? 0, until);
    sessionStorage.setItem(EMAIL_COOLDOWNS_KEY, JSON.stringify(active));
  } catch { /* Storage can be unavailable. */ }
  return { now, until };
}

export function startEmailCooldown(email: string, durationMs: number): { now: number; until: number } {
  const now = Date.now();
  const until = now + durationMs;
  saveEmailCooldown(email, until, now);
  return { now, until };
}

function parseRetryAfterHeader(header: string | null, now = Date.now()): string | undefined {
  const trimmed = header?.trim();
  if (!trimmed) return undefined;
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (Number.isFinite(seconds) && seconds > 0) return new Date(now + seconds * 1000).toISOString();
    return undefined;
  }
  const timestamp = Date.parse(trimmed);
  return Number.isFinite(timestamp) && timestamp > now ? new Date(timestamp).toISOString() : undefined;
}

export function safeRoommatePath(value: unknown, locale: Locale): string {
  const fallback = localizePath("/campus/roommates", locale);
  if (typeof value !== "string" || value.includes("\\") || value.includes("?") || value.includes("#")) return fallback;
  const path = value.replace(/^\/en(?=\/)/, "");
  return /^\/campus\/roommates(?:\/(?:new|me|[A-Za-z0-9_-]+))?$/.test(path) && !path.endsWith("/verify")
    ? localizePath(path, locale) : fallback;
}

function writePendingEmail(value: PendingEmail) {
  try { localStorage.setItem(EMAIL_KEY, JSON.stringify(value)); } catch { /* User can enter the address again. */ }
}
export function savePendingEmail(value: Omit<PendingEmail, "savedAt">) {
  writePendingEmail({ ...value, savedAt: Date.now() });
}
export function updatePendingEmailRemember(email: string, remember: boolean) {
  const pending = readPendingEmail();
  if (pending?.email === email) writePendingEmail({ ...pending, remember });
}
function removePendingEmailRecord() {
  try { localStorage.removeItem(EMAIL_KEY); } catch { /* Storage can be unavailable. */ }
}
export function clearPendingEmail() {
  removePendingEmailRecord();
  clearEmailCooldowns();
}
export function readPendingEmail(): PendingEmail | null {
  try {
    // A rate-limited request can have a cooldown without a successful send.
    const raw = localStorage.getItem(EMAIL_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as PendingEmail | null;
    if (!value || typeof value.email !== "string" || typeof value.savedAt !== "number" || Date.now() - value.savedAt >= EMAIL_TTL || value.savedAt > Date.now()) {
      removePendingEmailRecord(); return null;
    }
    return { ...value, remember: value.remember !== false };
  } catch { removePendingEmailRecord(); return null; }
}

export class RoommateApiError extends Error {
  constructor(public status: number, public code: string, public field?: string, public retryAt?: string) { super(code); }
}

export async function roommateRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/roommates/${path}`, { ...init, cache: "no-store", credentials: "same-origin", headers: { "Content-Type": "application/json", ...init.headers } });
  const data = await response.json().catch((error: unknown) => {
    if (response.ok) throw error;
    return null;
  });
  if (!response.ok) {
    const retryAt = typeof data?.retryAt === "string" && data.retryAt
      ? data.retryAt
      : response.status === 429
        ? parseRetryAfterHeader(response.headers.get("retry-after"))
        : undefined;
    const error = new RoommateApiError(response.status, data?.code ?? "REQUEST_FAILED", data?.field, retryAt);
    if (response.status === 401 || (response.status === 503 && error.code === "FEATURE_DISABLED")) {
      window.dispatchEvent(new CustomEvent(ROOMMATE_CLEAR_EVENT, { detail: { disabled: response.status === 503 } }));
    }
    throw error;
  }
  if (!data || typeof data !== "object") throw new Error("Invalid roommate response");
  return data as T;
}

export function roommateErrorMessage(error: unknown, text: RoommateText, locale: Locale): string {
  if (!(error instanceof RoommateApiError)) return text.failed;
  if (error.code === "EMAIL_PROVIDER_LIMIT") return text.emailLimit;
  if (error.code === "EMAIL_UNAVAILABLE") return text.emailUnavailable;
  if (error.code === "EMAIL_DISABLED") return text.emailDisabled;
  if (error.code === "WRITES_DISABLED") return text.writesDisabled;
  if (error.status === 400 && error.field) return text.validation[error.field.split(".")[0] as keyof typeof text.validation] ?? text.invalid;
  const message = error.status === 400 ? text.invalid : error.status === 401 ? text.expired : error.status === 403 ? text.forbidden : error.status === 404 ? text.closed : error.status === 409 ? text.conflict : error.status === 429 ? text.limited : error.status === 503 ? text.unavailable : text.failed;
  if (error.retryAt && Number.isFinite(Date.parse(error.retryAt))) return `${message} ${text.nextAllowed}: ${new Intl.DateTimeFormat(locale, { timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "short" }).format(new Date(error.retryAt))}`;
  return message;
}

export function jsonRequest(method: string, body: unknown): RequestInit { return { method, body: JSON.stringify(body) }; }
