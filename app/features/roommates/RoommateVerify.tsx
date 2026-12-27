"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useLocale } from "@/app/components/LocaleProvider";
import { Container } from "@/app/components/Container";
import { getRoommateText } from "@/lib/i18n/roommates";
import { ROOMMATE_EMAIL_COOLDOWN_MS } from "@/lib/roommates";
import { getDictionary, localizePath } from "@/lib/i18n";
import {
  clearPendingEmail,
  readEmailCooldowns,
  readPendingEmail,
  RoommateApiError,
  roommateErrorMessage,
  roommateRequest,
  safeRoommatePath,
  saveEmailCooldown,
  savePendingEmail,
  startEmailCooldown,
  updatePendingEmailRemember,
} from "./client";
import { inputClass, primaryClass, secondaryClass } from "./RoommateShared";

const MAX_COUNTDOWN_SECONDS = 120;

export default function RoommateVerify() {
  const locale = useLocale(); const text = getRoommateText(locale);
  const footer = getDictionary(locale).footer;
  const emailInput = useRef<HTMLInputElement>(null);
  const [restored, setRestored] = useState(false);
  const [email, setEmail] = useState(""); const [remember, setRemember] = useState(true);
  const [acceptedByAddress, setAcceptedByAddress] = useState<Record<string, true>>({});
  const [cooldownUntilByAddress, setCooldownUntilByAddress] = useState<Record<string, number>>({});
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const address = email.trim().toLowerCase();
  const sent = Boolean(address && acceptedByAddress[address]);
  const cooldownUntil = address ? (cooldownUntilByAddress[address] ?? 0) : 0;
  const remaining = cooldownUntil > now ? Math.ceil((cooldownUntil - now) / 1000) : 0;
  const waiting = remaining > 0;
  const canSubmit = restored && address !== "" && !busy && !waiting;
  const hasActiveCooldown = Object.values(cooldownUntilByAddress).some((until) => until > now);

  useEffect(() => {
    const current = Date.now();
    const restoredCooldowns = readEmailCooldowns(current);
    const pending = readPendingEmail();
    if (pending) {
      const pendingUntil = pending.savedAt + ROOMMATE_EMAIL_COOLDOWN_MS;
      if (pendingUntil > current) {
        restoredCooldowns[pending.email] = Math.max(restoredCooldowns[pending.email] ?? 0, pendingUntil);
        setRemember(pending.remember);
        setAcceptedByAddress((prev) => ({ ...prev, [pending.email]: true }));
      }
    }
    if (Object.keys(restoredCooldowns).length > 0) {
      setCooldownUntilByAddress(restoredCooldowns);
      setNow(current);
    }
    // The browser may already have filled the field before hydration.
    setEmail(emailInput.current?.value ?? "");
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!hasActiveCooldown) return;
    const timer = window.setInterval(() => {
      const tick = Date.now();
      setNow(tick);
      setCooldownUntilByAddress((prev) => {
        let changed = false;
        const next: Record<string, number> = {};
        for (const [key, until] of Object.entries(prev)) {
          if (until > tick) next[key] = until;
          else changed = true;
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasActiveCooldown]);

  function clearAcceptedFor(target: string) {
    setAcceptedByAddress((prev) => {
      if (!(target in prev)) return prev;
      const next = { ...prev };
      delete next[target];
      return next;
    });
  }

  function syncEmail() {
    const currentEmail = emailInput.current?.value ?? "";
    if (currentEmail !== email) {
      setEmail(currentEmail);
      setError("");
    }
    return currentEmail;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (syncEmail() !== email || !canSubmit) return;
    setError("");
    if (!/^[^\s@]+@syuin\.ac\.kr$/.test(address)) { setError(text.emailInvalid); emailInput.current?.focus(); return; }
    setBusy(true);
    try {
      const result = await roommateRequest<{ sent: boolean }>("auth/request-link", { method: "POST", body: JSON.stringify({ email: address, locale }) });
      if (result.sent !== true) {
        clearAcceptedFor(address);
        setError(text.emailUnavailable);
        return;
      }
      const next = new URLSearchParams(window.location.search).get("next");
      savePendingEmail({ email: address, remember, next: safeRoommatePath(next, locale) });
      const { now: current, until } = startEmailCooldown(address, ROOMMATE_EMAIL_COOLDOWN_MS);
      setNow(current);
      setCooldownUntilByAddress((prev) => ({ ...prev, [address]: until }));
      setAcceptedByAddress((prev) => ({ ...prev, [address]: true }));
    } catch (err) {
      clearAcceptedFor(address);
      if (err instanceof RoommateApiError && err.status === 429 && err.retryAt) {
        const parsedRetryAt = Date.parse(err.retryAt);
        const applied = Number.isFinite(parsedRetryAt) ? saveEmailCooldown(address, parsedRetryAt) : null;
        if (applied) {
          setNow(applied.now);
          setCooldownUntilByAddress((prev) => ({ ...prev, [address]: applied.until }));
        }
      }
      setError(roommateErrorMessage(err, text, locale));
    } finally { setBusy(false); }
  };
  return <Container size="sm" className="py-8"><h1 className="mt-4 text-2xl font-bold">{text.verifyTitle}</h1><p className="mt-2 text-neutral-600">{text.verifyHelp}</p>
    <form onSubmit={handleSubmit} className="mt-6 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <label htmlFor="roommate-email" className="text-sm font-medium">{text.email}</label>
      <input ref={emailInput} id="roommate-email" type="email" inputMode="email" autoComplete="email" required maxLength={254} readOnly={busy}
        onChange={syncEmail} onFocus={syncEmail} onBlur={syncEmail}
        placeholder="name@syuin.ac.kr" className={inputClass} aria-describedby="roommate-email-help" aria-invalid={error === text.emailInvalid} />
      <p id="roommate-email-help" className="mt-2 text-sm text-neutral-500">{text.emailHint}</p>
      <label className="mt-5 flex min-h-11 items-center gap-3">
        <input type="checkbox" disabled={!restored || busy} checked={remember} onChange={(event) => {
          setRemember(event.target.checked);
          updatePendingEmailRemember(syncEmail().trim().toLowerCase(), event.target.checked);
        }} className="h-4 w-4 accent-primary-600" />
        <span className="text-sm font-medium">{text.remember}</span>
      </label>
      <p className="mb-5 text-sm text-neutral-500">{text.rememberHelp}</p>
      {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={!canSubmit} className={`${primaryClass} w-full`}>
        {busy ? text.submitting : waiting ? (remaining <= MAX_COUNTDOWN_SECONDS ? text.resendWait(remaining) : text.resendWaitLater) : sent ? text.resend : text.send}
      </button>
      {sent && (
        <div className="mt-4 rounded-lg bg-primary-50 p-4">
          <div role="status">
            <p className="font-medium text-primary-900">{text.sent}</p>
            <p className="mt-2 text-sm text-primary-800">{text.sentHelp}</p>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 text-sm font-medium text-primary-700">
            <a className="inline-flex min-h-11 items-center underline" href="https://outlook.com/syuin.ac.kr" target="_blank" rel="noopener noreferrer">{text.openMailbox}</a>
            <a className="inline-flex min-h-11 items-center underline" href="https://security.microsoft.com/quarantine?viewid=Email" target="_blank" rel="noopener noreferrer">{text.openQuarantine}</a>
          </div>
        </div>
      )}
    </form>
    <div className="mt-5 space-y-3 text-sm text-neutral-600"><p>{text.mailPrivacy}</p><a href="https://www.syu.ac.kr/blog/2026%ED%95%99%EB%85%84%EB%8F%84-%EC%8B%A0-%ED%8E%B8%EC%9E%85%EC%83%9D-%EC%A0%95%EB%B3%B4%EC%84%9C%EB%B9%84%EC%8A%A4-%EC%9D%B4%EC%9A%A9-%EC%95%88%EB%82%B4/" target="_blank" rel="noopener noreferrer" className="inline-block text-primary-700 underline">{text.mailGuide}</a><p>{text.scopeHint}</p><p>{text.termsHint}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href={localizePath("/terms", locale)} className="text-primary-700 underline">{footer.terms}</Link>
        <Link href={localizePath("/privacy", locale)} className="text-primary-700 underline">{footer.privacy}</Link>
        <Link href={localizePath("/campus", locale)} onClick={clearPendingEmail} className={secondaryClass}>{text.cancel}</Link>
      </div>
    </div>
  </Container>;
}
