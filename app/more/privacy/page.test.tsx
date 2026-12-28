import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NotificationPrivacyPage from "./page";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { setAnalyticsEnabled } from "@/lib/analytics-privacy";
import { dictionaries, type Locale } from "@/lib/i18n";
import {
  disablePushNotifications,
  enablePushNotifications,
  FCM_TOKEN_KEY,
  getNotificationPreference,
  PushSubscriptionError,
  retryPushUnsubscription,
} from "@/lib/push-notifications";

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/lib/push-notifications", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/push-notifications")>()),
  enablePushNotifications: vi.fn(),
  disablePushNotifications: vi.fn(),
  retryPushUnsubscription: vi.fn(),
}));

function renderPage(locale: Locale = "ko") {
  return render(
    <LocaleProvider locale={locale}>
      <NotificationPrivacyPage />
    </LocaleProvider>,
  );
}

describe("NotificationPrivacyPage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-04T12:00:00Z"));
    vi.mocked(enablePushNotifications).mockReset();
    vi.mocked(disablePushNotifications).mockReset();
    vi.mocked(retryPushUnsubscription).mockReset();
    localStorage.clear();
    Object.defineProperty(window, "Notification", {
      configurable: true,
      value: { permission: "granted" },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(["ko", "en"] as const)("provides a scoped %s analytics refusal link without changing notification controls", (locale) => {
    const text = dictionaries[locale].pages.notificationPrivacy;
    renderPage(locale);
    expect(screen.getByText(text.analyticsCookies)).toBeInTheDocument();
    expect(screen.getByText(text.analyticsRefusal)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: text.analyticsOptOutLink })).toHaveAttribute("href", `https://tools.google.com/dlpage/gaoptout?hl=${locale}`);
    const policy = screen.getByRole("link", { name: text.privacyPolicyLink });
    expect(policy).toHaveAttribute("href", locale === "en" ? "/en/privacy" : "/privacy");
    expect(policy).toHaveClass("ui-button", "ui-button-secondary");
    expect(enablePushNotifications).not.toHaveBeenCalled();
    expect(disablePushNotifications).not.toHaveBeenCalled();
  });

  it.each(["ko", "en"] as const)("allows declining the %s prompt without requesting permission or unsubscribing", (locale) => {
    const previous = Object.getOwnPropertyDescriptor(navigator, "serviceWorker");
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: {} });
    try {
      const dictionary = dictionaries[locale];
      renderPage(locale);
      const dismiss = screen.getByRole("button", { name: dictionary.notificationPrompt.dismiss });
      const enable = screen.getByRole("button", { name: dictionary.pages.notificationPrivacy.enableAction });
      expect(dismiss.nextElementSibling).toBe(enable);
      fireEvent.click(dismiss);
      expect(getNotificationPreference()).toBe("disabled");
      expect(dismiss).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: dictionary.pages.notificationPrivacy.enableAction })).toBeEnabled();
      expect(enablePushNotifications).not.toHaveBeenCalled();
      expect(disablePushNotifications).not.toHaveBeenCalled();
    } finally {
      if (previous) Object.defineProperty(navigator, "serviceWorker", previous);
      else Reflect.deleteProperty(navigator, "serviceWorker");
    }
  });

  it("omits the empty button row when notifications are unsupported", () => {
    Reflect.deleteProperty(window, "Notification");
    const text = dictionaries.ko.pages.notificationPrivacy;
    renderPage();
    const status = screen.getByRole("heading", { name: text.statusTitle }).parentElement!;
    expect(status).toHaveTextContent(text.permissionStates.unsupported);
    expect(status.querySelector("button, div:empty")).toBeNull();
  });

  it("defaults analytics on and persists an explicit off choice without changing push", () => {
    renderPage("en");
    const control = screen.getByRole("button", { name: "Allow Google Analytics" });
    expect(control).toHaveAttribute("aria-pressed", "true");
    expect(control.querySelector("svg")?.parentElement).toBeVisible();
    fireEvent.click(control);
    expect(control).toHaveAttribute("aria-pressed", "false");
    expect(control.querySelector("svg")?.parentElement).toHaveClass("invisible");
    expect(localStorage.getItem("syu_analytics_disabled")).toBe("true");
    expect(enablePushNotifications).not.toHaveBeenCalled();
    expect(disablePushNotifications).not.toHaveBeenCalled();
  });

  it.each(["ko", "en"] as const)("announces that %s refusal applies to this page when both stores reject writes", (locale) => {
    const text = dictionaries[locale].pages.notificationPrivacy;
    const storage = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("fixture quota", "QuotaExceededError");
    });
    const cookie = vi.spyOn(document, "cookie", "set").mockImplementation(() => {});
    try {
      renderPage(locale);
      const control = screen.getByRole("button", { name: text.analyticsSetting });
      fireEvent.click(control);
      expect(control).toHaveAttribute("aria-pressed", "false");
      const notice = screen.getByText(text.analyticsDisableFailure);
      expect(notice).toHaveAttribute("role", "status");
      expect(control).toHaveAttribute("aria-describedby", notice.id);
      expect(localStorage.getItem("syu_analytics_disabled")).toBeNull();
      expect(disablePushNotifications).not.toHaveBeenCalled();
    } finally {
      storage.mockRestore();
      cookie.mockRestore();
      setAnalyticsEnabled(true);
    }
  });

  it("keeps analytics off if the browser refuses to remove the opt-out cookie", () => {
    const text = dictionaries.en.pages.notificationPrivacy;
    const read = vi.spyOn(document, "cookie", "get").mockReturnValue("__Host-syu_analytics_disabled=true");
    const write = vi.spyOn(document, "cookie", "set").mockImplementation(() => {});
    try {
      renderPage("en");
      const control = screen.getByRole("button", { name: text.analyticsSetting });
      expect(control).toHaveAttribute("aria-pressed", "false");
      fireEvent.click(control);
      expect(control).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByText(text.analyticsEnableFailure)).toHaveAttribute("role", "status");
    } finally {
      read.mockRestore();
      write.mockRestore();
    }
  });

  it.each(["ko", "en"] as const)("shows simple %s registration labels and progress", async (locale) => {
    const text = dictionaries[locale].pages.notificationPrivacy;
    vi.mocked(enablePushNotifications).mockImplementation((options) => {
      options?.onStatus?.("requesting-fcm-token");
      return new Promise(() => {});
    });
    renderPage(locale);
    expect(screen.getByRole("heading", { name: text.statusTitle })).toBeInTheDocument();
    expect(screen.getByText(text.tokenMissing)).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: text.enableAction }));
    });

    expect(screen.getByText(text.statusMessages.requestingFcmToken)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/FCM|Firebase|VAPID|토큰|서비스 워커|service worker/i);
  });

  it.each([
    "브라우저에서 알림 권한이 차단되었습니다.",
    "브라우저 알림 권한이 허용되지 않았습니다.",
  ])("keeps the %s permission message in notification settings", async (message) => {
    const text = dictionaries.ko.pages.notificationPrivacy;
    vi.mocked(enablePushNotifications).mockRejectedValue(new Error(message));
    renderPage();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: text.enableAction }));
    });

    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByText(text.tokenMissing)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: text.enableAction })).toBeEnabled();
  });

  it.each(["ko", "en"] as const)(
    "shows a %s retry deadline and keeps a failed new subscription inactive",
    async (locale) => {
      const text = dictionaries[locale].pages.notificationPrivacy;
      const retryAt = Date.now() + 60_000;
      vi.mocked(enablePushNotifications).mockRejectedValue(
        new PushSubscriptionError(429, retryAt, "subscribe-token-ip", true),
      );
      renderPage(locale);
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: text.enableAction }));
      });

      expect(
        screen.getByText(
          text.rateLimited.replace(
            "{time}",
            new Date(retryAt).toLocaleString(locale === "ko" ? "ko-KR" : "en-US"),
          ),
        ),
      ).toBeInTheDocument();
      expect(screen.getByText(text.tokenMissing)).toBeInTheDocument();
      const retryButton = screen.getByRole("button", { name: text.enableAction });
      expect(retryButton).toBeDisabled();
      fireEvent.click(retryButton);
      expect(enablePushNotifications).toHaveBeenCalledTimes(1);
      await act(async () => {
        vi.advanceTimersByTime(60_000);
      });
      expect(retryButton).toBeEnabled();
      expect(enablePushNotifications).toHaveBeenCalledTimes(1);
    },
  );

  it("keeps the existing token and lets the user unsubscribe during subscribe cooldown", async () => {
    const text = dictionaries.ko.pages.notificationPrivacy;
    vi.mocked(enablePushNotifications).mockImplementation(async () => {
      localStorage.setItem(FCM_TOKEN_KEY, "existing-token");
      throw new PushSubscriptionError(429, Date.now() + 60_000, "subscribe-token-ip");
    });
    vi.mocked(disablePushNotifications).mockImplementation(async () => {
      localStorage.removeItem(FCM_TOKEN_KEY);
    });
    renderPage();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: text.enableAction }));
    });

    expect(screen.getByText(text.tokenSubscribed)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: text.disableAction })).toBeEnabled();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: text.disableAction }));
    });
    expect(disablePushNotifications).toHaveBeenCalledTimes(1);
    expect(screen.getByText(text.tokenMissing)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: text.enableAction })).toBeEnabled();
  });

  it("shows the saved unsubscribe deadline on reload and enables only cleanup retry when it expires", async () => {
    const text = dictionaries.en.pages.notificationPrivacy;
    const retryAt = Date.now() + 17_000;
    localStorage.setItem("notification_preference", "disabled");
    localStorage.setItem("fcm_token_cleanup", JSON.stringify({
      id: "earlier", registrations: [{ token: "earlier-fcm-token" }], browserPending: false, retryAt,
    }));
    vi.mocked(retryPushUnsubscription).mockImplementation(async () => {
      localStorage.removeItem("fcm_token_cleanup");
    });
    renderPage("en");

    const retry = screen.getByRole("button", { name: text.retryCleanup });
    expect(retry).toBeDisabled();
    expect(screen.getByRole("button", { name: text.enableAction })).toBeEnabled();
    expect(screen.getByText(text.rateLimited.replace("{time}", new Date(retryAt).toLocaleString("en-US")))).toBeInTheDocument();
    fireEvent.click(retry);
    expect(retryPushUnsubscription).not.toHaveBeenCalled();

    await act(async () => { vi.advanceTimersByTime(17_000); });
    expect(retry).toBeEnabled();
    await act(async () => { fireEvent.click(retry); });
    expect(retryPushUnsubscription).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: text.retryCleanup })).not.toBeInTheDocument();
  });

  it("shows deferred browser cleanup without a dead-end retry action", () => {
    const text = dictionaries.en.pages.notificationPrivacy;
    Object.defineProperty(navigator, "locks", { configurable: true, value: undefined });
    localStorage.setItem("notification_preference", "disabled");
    localStorage.setItem("fcm_token_cleanup", JSON.stringify({ id: "earlier", registrations: [], browserPending: true }));
    renderPage("en");
    expect(screen.getByText(text.tokenMissing)).toBeInTheDocument();
    expect(screen.getByText(text.cleanupBrowserDeferred)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: text.retryCleanup })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: text.enableAction })).toBeEnabled();
  });
});
