import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getRoommateText } from "@/lib/i18n/roommates";
import { clearPendingEmail, readPendingEmail, saveEmailCooldown, savePendingEmail } from "./client";
import RoommateVerify from "./RoommateVerify";

afterEach(() => { clearPendingEmail(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it.each([
  { locale: "ko", source: "accepted", seconds: 60 },
  { locale: "en", source: "rate-limited", seconds: 90 },
] as const)("keeps $source submission disabled from server HTML through cooldown restoration", ({ locale, source, seconds }) => {
  vi.useFakeTimers();
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  const text = getRoommateText(locale);
  const email = "student@syuin.ac.kr";
  if (source === "accepted") savePendingEmail({ email, remember: false, next: "/campus/roommates" });
  else saveEmailCooldown(email, Date.now() + seconds * 1000);
  const ui = <LocaleProvider locale={locale}><RoommateVerify /></LocaleProvider>;
  const container = document.createElement("div");
  container.innerHTML = renderToString(ui);
  const input = container.querySelector<HTMLInputElement>("#roommate-email")!;
  const button = container.querySelector("button[type=submit]")!;
  expect(input.closest("form")).toHaveClass("roommate-auth-card");
  expect(button).toHaveClass("ui-button-primary", "w-full");
  expect(container.querySelector("[type=checkbox]")).toHaveAttribute("aria-describedby", "roommate-remember-help");
  expect(input).toHaveValue("");
  expect(button).toBeDisabled();
  expect(container.querySelector("[type=checkbox]")).toBeDisabled();

  // The browser may fill this field before React has attached its event listeners.
  document.body.append(container);
  input.value = "Student@syuin.ac.kr";
  const observer = new MutationObserver(() => {});
  observer.observe(button, { attributes: true, attributeFilter: ["disabled"] });
  const onRecoverableError = vi.fn();
  render(ui, { container, hydrate: true, onRecoverableError });
  expect(observer.takeRecords()).toHaveLength(0);
  observer.disconnect();
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(input).toHaveValue("Student@syuin.ac.kr");
  expect(screen.getByRole("button", { name: text.resendWait(seconds) })).toBeDisabled();
  expect(screen.getByRole("checkbox")).toBeEnabled();
  fireEvent.submit(input.form!);
  expect(request).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: "another@syuin.ac.kr" } });
  expect(button).toBeEnabled();
});

it("does not send to a stale address if autofill changes the field without an input event", () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  saveEmailCooldown("limited@syuin.ac.kr", Date.now() + 90_000);
  render(<RoommateVerify />);
  const input = screen.getByRole<HTMLInputElement>("textbox");
  input.value = "another@syuin.ac.kr";
  fireEvent.focus(input);
  expect(screen.getByRole("button")).toBeEnabled();
  input.value = "limited@syuin.ac.kr";
  fireEvent.submit(input.form!);
  expect(request).not.toHaveBeenCalled();
  expect(screen.getByRole("button")).toBeDisabled();
  input.value = "another@syuin.ac.kr";
  fireEvent.blur(input);
  expect(screen.getByRole("button")).toBeEnabled();
});

it("allows a new address even when storage is blocked and keeps an empty form disabled", () => {
  const storage = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
  try {
    render(<RoommateVerify />);
    const input = screen.getByRole("textbox");
    expect(screen.getByRole("button")).toBeDisabled();
    fireEvent.change(input, { target: { value: "student@syuin.ac.kr" } });
    expect(screen.getByRole("button")).toBeEnabled();
    fireEvent.change(input, { target: { value: "" } });
    expect(screen.getByRole("button")).toBeDisabled();
  } finally {
    storage.mockRestore();
  }
});

it.each(["ko", "en"] as const)("tracks the accepted address and clears success on a failed resend in %s", async (locale) => {
  vi.useFakeTimers();
  const text = getRoommateText(locale);
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ sent: true }))
    .mockResolvedValueOnce(Response.json({ code: "EMAIL_UNAVAILABLE" }, { status: 503 }));
  vi.stubGlobal("fetch", request);
  render(<LocaleProvider locale={locale}><RoommateVerify /></LocaleProvider>);
  const input = screen.getByLabelText(text.email);
  fireEvent.change(input, { target: { value: "Student@syuin.ac.kr" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: text.send })); });
  expect(screen.getByRole("status")).toHaveTextContent(text.sent);
  expect(screen.getByRole("link", { name: text.openMailbox })).toHaveAttribute("href", "https://outlook.com/syuin.ac.kr");
  expect(screen.getByRole("link", { name: text.openQuarantine })).toHaveAttribute("href", "https://security.microsoft.com/quarantine?viewid=Email");
  for (const name of [text.openMailbox, text.openQuarantine]) {
    expect(screen.getByRole("link", { name })).toHaveClass("min-h-12", "items-center");
  }
  expect(readPendingEmail()?.email).toBe("student@syuin.ac.kr");
  expect(screen.getByRole("button", { name: text.resendWait(60) })).toBeDisabled();
  fireEvent.change(input, { target: { value: "other@syuin.ac.kr" } });
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.getByRole("button", { name: text.send })).toBeEnabled();
  fireEvent.change(input, { target: { value: "student@syuin.ac.kr" } });
  act(() => vi.advanceTimersByTime(59_999));
  expect(screen.getByRole("button", { name: text.resendWait(1) })).toBeDisabled();
  expect(request).toHaveBeenCalledTimes(1);
  act(() => vi.advanceTimersByTime(1));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: text.resend })); });
  expect(screen.getByRole("alert")).toHaveTextContent(text.emailUnavailable);
  expect(screen.queryByRole("status")).toBeNull();
  expect(request).toHaveBeenCalledTimes(2);
});

it("does not save an address or show success for an unconfirmed API response", async () => {
  const text = getRoommateText("ko");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ sent: false })));
  render(<RoommateVerify />);
  fireEvent.change(screen.getByLabelText(text.email), { target: { value: "student@syuin.ac.kr" } });
  fireEvent.click(screen.getByRole("button", { name: text.send }));
  expect(await screen.findByRole("alert")).toHaveTextContent(text.emailUnavailable);
  expect(screen.queryByRole("status")).toBeNull();
  expect(readPendingEmail()).toBeNull();
});

it.each(["ko", "en"] as const)("keeps %s verification cancellation below the form and clears only the pending email", (locale: Locale) => {
  const text = getRoommateText(locale);
  const dictionary = getDictionary(locale);
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  savePendingEmail({ email: "sample@syuin.ac.kr", remember: true, next: "/campus/roommates" });
  const { container } = render(<LocaleProvider locale={locale}><RoommateVerify /></LocaleProvider>);
  expect(container.firstElementChild?.firstElementChild).toBe(screen.getByRole("heading", { name: text.verifyTitle }));
  const cancel = screen.getByRole("link", { name: text.cancel });
  expect(cancel).toHaveClass("ui-button-secondary");
  expect(cancel).toHaveAttribute("href", locale === "en" ? "/en/campus" : "/campus");
  expect(cancel.parentElement).toContainElement(screen.getByRole("link", { name: dictionary.footer.privacy }));
  for (const name of [text.mailGuide, dictionary.footer.terms, dictionary.footer.privacy]) {
    expect(screen.getByRole("link", { name })).toHaveClass("min-h-12", "items-center", "underline");
  }
  expect(container.querySelector("form")!.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(readPendingEmail()).not.toBeNull();
  cancel.addEventListener("click", (event) => event.preventDefault());
  fireEvent.click(cancel);
  expect(readPendingEmail()).toBeNull();
  expect(request).not.toHaveBeenCalled();
});

it("restores remaining cooldown and accepted status after reload from pending email", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-04T06:00:00Z"));
  const text = getRoommateText("ko");
  savePendingEmail({ email: "student@syuin.ac.kr", remember: true, next: "/campus/roommates" });
  vi.advanceTimersByTime(25_000);
  render(<RoommateVerify />);
  fireEvent.change(screen.getByLabelText(text.email), { target: { value: "student@syuin.ac.kr" } });
  expect(screen.getByRole("status")).toHaveTextContent(text.sent);
  expect(screen.getByRole("button", { name: text.resendWait(35) })).toBeDisabled();
  act(() => vi.advanceTimersByTime(35_000));
  expect(screen.getByRole("button", { name: text.resend })).toBeEnabled();
});

it("keeps the original send time when changing the remember setting before reload", async () => {
  vi.useFakeTimers();
  const text = getRoommateText("ko");
  const email = "student@syuin.ac.kr";
  const request = vi.fn().mockResolvedValue(Response.json({ sent: true }));
  vi.stubGlobal("fetch", request);
  const firstRender = render(<RoommateVerify />);
  fireEvent.change(screen.getByLabelText(text.email), { target: { value: email } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: text.send })); });
  const sentAt = Date.now();
  act(() => vi.advanceTimersByTime(55_000));
  fireEvent.click(screen.getByRole("checkbox", { name: text.remember }));
  expect(readPendingEmail()).toMatchObject({ email, remember: false, savedAt: sentAt });
  firstRender.unmount();

  render(<RoommateVerify />);
  fireEvent.change(screen.getByLabelText(text.email), { target: { value: email } });
  expect(screen.getByRole("checkbox", { name: text.remember })).not.toBeChecked();
  expect(screen.getByRole("button", { name: text.resendWait(5) })).toBeDisabled();
  act(() => vi.advanceTimersByTime(5_000));
  expect(screen.getByRole("button", { name: text.resend })).toBeEnabled();
  expect(request).toHaveBeenCalledTimes(1);
});

it("preserves an accepted address cooldown and status when submitting another address fails", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-04T06:00:00Z"));
  const text = getRoommateText("ko");
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ sent: true }))
    .mockResolvedValueOnce(Response.json({ code: "EMAIL_UNAVAILABLE" }, { status: 503 }));
  vi.stubGlobal("fetch", request);
  render(<RoommateVerify />);
  const input = screen.getByLabelText(text.email);
  fireEvent.change(input, { target: { value: "first@syuin.ac.kr" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: text.send })); });
  expect(screen.getByRole("button", { name: text.resendWait(60) })).toBeDisabled();
  act(() => vi.advanceTimersByTime(10_000));
  fireEvent.change(input, { target: { value: "second@syuin.ac.kr" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: text.send })); });
  expect(screen.getByRole("alert")).toHaveTextContent(text.emailUnavailable);
  fireEvent.change(input, { target: { value: "first@syuin.ac.kr" } });
  expect(screen.getByRole("status")).toHaveTextContent(text.sent);
  expect(screen.getByRole("button", { name: text.resendWait(50) })).toBeDisabled();
});

it("locks the submit button from 429 retryAt and uses generic wait copy for limits over 120 seconds", async () => {
  vi.useFakeTimers();
  const base = Date.parse("2026-10-04T06:00:00Z");
  vi.setSystemTime(base);
  const text = getRoommateText("ko");
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ code: "RATE_LIMITED", retryAt: new Date(base + 45_000).toISOString() }, { status: 429 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ code: "RATE_LIMITED" }), { status: 429, headers: { "Content-Type": "application/json", "Retry-After": "3600" } }));
  vi.stubGlobal("fetch", request);
  let view = render(<RoommateVerify />);
  fireEvent.change(screen.getByLabelText(text.email), { target: { value: "short@syuin.ac.kr" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: text.send })); });
  expect(screen.getByRole("button", { name: text.resendWait(45) })).toBeDisabled();

  // A 429 can be the first response, with no successful send in localStorage.
  for (const remaining of [30, 15]) {
    view.unmount();
    act(() => vi.advanceTimersByTime(15_000));
    view = render(<RoommateVerify />);
    fireEvent.change(screen.getByLabelText(text.email), { target: { value: "short@syuin.ac.kr" } });
    expect(screen.getByRole("button", { name: text.resendWait(remaining) })).toBeDisabled();
    expect(screen.queryByRole("status")).toBeNull();
  }

  fireEvent.change(screen.getByLabelText(text.email), { target: { value: "hourly@syuin.ac.kr" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: text.send })); });
  expect(screen.getByRole("button", { name: text.resendWaitLater })).toBeDisabled();
});
