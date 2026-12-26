import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ROOMMATE_CLEAR_EVENT,
  RoommateApiError,
  roommateErrorMessage,
  clearPendingEmail,
  readEmailCooldowns,
  readPendingEmail,
  roommateRequest,
  safeRoommatePath,
  saveEmailCooldown,
  savePendingEmail,
} from "./client";
import { getRoommateText } from "@/lib/i18n/roommates";

describe("roommate browser privacy", () => {
  it.each(["ko", "en"] as const)("does not blame inputs for a server failure in %s", (locale) => {
    const text = getRoommateText(locale);
    expect(roommateErrorMessage(new RoommateApiError(500, "INTERNAL_ERROR"), text, locale)).toBe(text.failed);
    expect(roommateErrorMessage(new RoommateApiError(400, "INVALID_BODY"), text, locale)).toBe(text.invalid);
    expect(roommateErrorMessage(new TypeError("Failed to fetch"), text, locale)).toBe(text.failed);
  });
  it("rejects unreadable success bodies and still clears private UI for an unreadable 401", async () => {
    const clear = vi.fn(); window.addEventListener(ROOMMATE_CLEAR_EVENT, clear);
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response("upstream html"))
      .mockResolvedValueOnce(Response.json(null))
      .mockResolvedValueOnce(new Response("upstream html", { status: 401 })));
    await expect(roommateRequest("posts", { method: "POST" })).rejects.toThrow();
    await expect(roommateRequest("posts", { method: "POST" })).rejects.toThrow();
    expect(clear).not.toHaveBeenCalled();
    await expect(roommateRequest("posts")).rejects.toMatchObject({ status: 401 });
    expect(clear).toHaveBeenCalledTimes(1);
    window.removeEventListener(ROOMMATE_CLEAR_EVENT, clear);
  });
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); vi.unstubAllGlobals(); });
  it("allows only internal roommate destinations and keeps the current locale", () => {
    expect(safeRoommatePath("/campus/roommates/abc_123", "en")).toBe("/en/campus/roommates/abc_123");
    for (const value of ["https://evil.example", "//evil.example", "/campus/roommates/verify", "/campus/roommates/x?email=x", "/campus/roommates/../admin", "/en/campus/roommates/verify/finish"]) expect(safeRoommatePath(value, "ko")).toBe("/campus/roommates");
  });
  it("expires a temporary email after 24 hours and removes it on cancellation", () => {
    vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    savePendingEmail({ email: "student@syuin.ac.kr", remember: false, next: "/campus/roommates/me" });
    expect(readPendingEmail()?.remember).toBe(false);
    vi.spyOn(Date, "now").mockReturnValue(1_000_000 + 24 * 3600000);
    expect(readPendingEmail()).toBeNull();
    expect(localStorage.length).toBe(0);
    savePendingEmail({ email: "student@syuin.ac.kr", remember: true, next: "/campus/roommates" });
    clearPendingEmail(); expect(readPendingEmail()).toBeNull();
  });
  it("keeps another address's retry limit when the pending email expires", () => {
    const clock = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    savePendingEmail({ email: "first@syuin.ac.kr", remember: true, next: "/campus/roommates" });
    const now = 1_000_000 + 24 * 3600000;
    clock.mockReturnValue(now);
    saveEmailCooldown("second@syuin.ac.kr", now + 45_000);
    expect(readPendingEmail()).toBeNull();
    expect(readEmailCooldowns()).toEqual({ "second@syuin.ac.kr": now + 45_000 });
    clearPendingEmail();
    expect(readEmailCooldowns()).toEqual({});
  });
  it("clears private UI for 401 and feature disable, but not an infrastructure outage", async () => {
    const clear = vi.fn(); window.addEventListener(ROOMMATE_CLEAR_EVENT, clear);
    const request = vi.fn().mockResolvedValueOnce(Response.json({ code: "AUTH_UNAVAILABLE" }, { status: 503 })).mockResolvedValueOnce(Response.json({ code: "SESSION_EXPIRED" }, { status: 401 })).mockResolvedValueOnce(Response.json({ code: "FEATURE_DISABLED" }, { status: 503 }));
    vi.stubGlobal("fetch", request);
    await expect(roommateRequest("posts")).rejects.toMatchObject({ status: 503 }); expect(clear).not.toHaveBeenCalled();
    await expect(roommateRequest("posts")).rejects.toMatchObject({ status: 401 }); expect(clear).toHaveBeenCalledTimes(1);
    await expect(roommateRequest("posts")).rejects.toMatchObject({ status: 503 }); expect(clear).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[0][1]).toMatchObject({ cache: "no-store", credentials: "same-origin" });
    window.removeEventListener(ROOMMATE_CLEAR_EVENT, clear);
  });
  it("falls back to Retry-After header on 429 and prunes or clears session cooldowns", async () => {
    const now = Date.parse("2026-10-04T06:00:00Z");
    vi.spyOn(Date, "now").mockReturnValue(now);
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ code: "RATE_LIMITED" }), { status: 429, headers: { "Retry-After": "42" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ code: "RATE_LIMITED" }), { status: 429, headers: { "Retry-After": new Date(now + 120_000).toUTCString() } })));
    await expect(roommateRequest("auth/request-link", { method: "POST" })).rejects.toMatchObject({
      status: 429,
      retryAt: new Date(now + 42_000).toISOString(),
    });
    await expect(roommateRequest("auth/request-link", { method: "POST" })).rejects.toMatchObject({
      status: 429,
      retryAt: new Date(now + 120_000).toISOString(),
    });
    saveEmailCooldown("Student@syuin.ac.kr", now + 60_000, now);
    expect(readEmailCooldowns(now)).toEqual({ "student@syuin.ac.kr": now + 60_000 });
    expect(readEmailCooldowns(now + 60_000)).toEqual({});
    expect(sessionStorage.length).toBe(0);
    saveEmailCooldown("student@syuin.ac.kr", now + 60_000, now);
    clearPendingEmail();
    expect(sessionStorage.length).toBe(0);
  });
});
