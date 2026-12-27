"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import { Button } from "@/app/components/Button";
import { Card } from "@/app/components/Card";
import { Container } from "@/app/components/Container";
import { Icon } from "@/app/components/Icon";
import { AnalyticsPrivacyControl } from "./AnalyticsPrivacyControl";
import {
  useDictionary,
  useLocale,
} from "@/app/components/LocaleProvider";
import {
  FCM_TOKEN_KEY,
  PushSubscriptionError,
  disablePushNotifications,
  enablePushNotifications,
  getNotificationPreference,
  getPendingPushUnsubscription,
  retryPushUnsubscription,
  setNotificationPreference,
  type PushNotificationStatus,
} from "@/lib/push-notifications";
import { getPushErrorMessage } from "@/lib/push-notification-messages";
import { localizePath, type Dictionary } from "@/lib/i18n";

type PermissionState = "granted" | "denied" | "default" | "unsupported";
type NotificationPrivacyDictionary =
  Dictionary["pages"]["notificationPrivacy"];

export default function NotificationPrivacyPage() {
  const dictionary = useDictionary();
  const locale = useLocale();
  const text = dictionary.pages.notificationPrivacy;
  const [isReady, setIsReady] = useState(false);
  const [permission, setPermission] = useState<PermissionState>("unsupported");
  const [hasToken, setHasToken] = useState(false);
  const [canDismiss, setCanDismiss] = useState(false);
  const [pendingCleanup, setPendingCleanup] = useState<ReturnType<typeof getPendingPushUnsubscription>>();
  const [isProcessing, setIsProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const cleanupRetryAt = pendingCleanup?.retryAt;

  useEffect(() => {
    if (retryAt === null) return;
    const timeout = window.setTimeout(
      () => setRetryAt(null),
      Math.max(0, retryAt - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [retryAt]);

  const refreshStatus = useCallback(() => {
    setPermission(
      "Notification" in window
        ? (Notification.permission as PermissionState)
        : "unsupported",
    );
    const preference = getNotificationPreference();
    const registered = preference !== "disabled" && Boolean(localStorage.getItem(FCM_TOKEN_KEY));
    setHasToken(registered);
    setCanDismiss(!registered && !preference && "serviceWorker" in navigator);
    setPendingCleanup(getPendingPushUnsubscription());
  }, []);

  useEffect(() => {
    refreshStatus();
    setIsReady(true);
    window.addEventListener("storage", refreshStatus);
    return () => window.removeEventListener("storage", refreshStatus);
  }, [refreshStatus]);

  useEffect(() => {
    if (cleanupRetryAt === undefined) return;
    const timeout = window.setTimeout(refreshStatus, Math.max(0, cleanupRetryAt - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [cleanupRetryAt, refreshStatus]);

  const handleEnable = async () => {
    setIsProcessing(true);
    setMessage("");

    try {
      await enablePushNotifications({
        onStatus: (status) => setMessage(getStatusLabel(status, text)),
      });
      setRetryAt(null);
    } catch (error) {
      if (error instanceof PushSubscriptionError && error.status === 429) {
        setRetryAt(error.retryAt ?? Date.now() + 60_000);
      }
      setMessage(getPushErrorMessage(error, text, text.enableError, locale));
    } finally {
      refreshStatus();
      setIsProcessing(false);
    }
  };

  const handleDismiss = () => {
    try {
      setNotificationPreference("disabled");
      setMessage("");
      refreshStatus();
    } catch {
      setMessage(text.disableError);
    }
  };

  const handleDisable = async (retry = false) => {
    setIsProcessing(true);
    setMessage("");

    try {
      if (retry) {
        await retryPushUnsubscription();
        if (!getPendingPushUnsubscription()) setMessage(text.cleanupSuccess);
      } else {
        const disabling = disablePushNotifications();
        refreshStatus();
        await disabling;
        setMessage(text.disableSuccess);
      }
    } catch (error) {
      if (!(error instanceof PushSubscriptionError && error.status === 429)) {
        setMessage(getPushErrorMessage(error, text, text.disableError, locale));
      }
    } finally {
      setRetryAt(null);
      refreshStatus();
      setIsProcessing(false);
    }
  };

  return (
    <Container className="py-6 sm:py-8">
      <h1 className="mb-8 text-2xl font-bold text-neutral-900 sm:text-3xl">
        {text.title}
      </h1>

      <div className="grid gap-4">
        <Card hover={false} className="border border-neutral-200">
          <div className="flex items-start gap-3">
            <Icon
              name="info"
              size={22}
              color="rgb(37, 99, 235)"
              className="mt-0.5 flex-shrink-0"
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-neutral-900">
                {text.statusTitle}
              </h2>
              <p className="mt-2 text-sm leading-6 text-neutral-600">
                {text.permissionLabel}:{" "}
                <strong className="text-neutral-900">
                  {isReady
                    ? getPermissionLabel(permission, text)
                    : text.checking}
                </strong>
              </p>
              <p className="mt-2 text-sm leading-6 text-neutral-600">
                {text.tokenLabel}:{" "}
                <strong className="text-neutral-900">
                  {isReady
                    ? hasToken
                      ? text.tokenSubscribed
                      : text.tokenMissing
                    : text.checking}
                </strong>
              </p>

              {message && (
                <p
                  className="mt-3 rounded-lg bg-neutral-100 px-3 py-2 text-sm text-neutral-700"
                  aria-live="polite"
                >
                  {message}
                </p>
              )}
              {pendingCleanup && (
                <p className="mt-3 text-sm leading-6 text-amber-800" aria-live="polite">
                  {pendingCleanup.browserDeferred ? text.cleanupBrowserDeferred : text.cleanupPending}
                  {cleanupRetryAt !== undefined && (
                    <span className="block">{getPushErrorMessage(new PushSubscriptionError(429, cleanupRetryAt), text, text.disableError, locale)}</span>
                  )}
                </p>
              )}

              {isReady && (permission !== "unsupported" || hasToken || pendingCleanup?.canRetry) && (
                <div className="mt-4 grid gap-2 sm:flex sm:flex-wrap">
                  {!hasToken && permission !== "unsupported" && (
                    <Button
                      onClick={handleEnable}
                      disabled={
                        isProcessing || retryAt !== null || permission === "denied"
                      }
                    >
                      {isProcessing ? text.enableProcessing : text.enableAction}
                    </Button>
                  )}
                  {canDismiss && permission !== "denied" && permission !== "unsupported" && (
                    <Button variant="secondary" onClick={handleDismiss} disabled={isProcessing}>
                      {dictionary.notificationPrompt.dismiss}
                    </Button>
                  )}
                  {hasToken && (
                    <Button
                      variant="secondary"
                      onClick={() => handleDisable()}
                      disabled={isProcessing}
                    >
                      {isProcessing
                        ? text.disableProcessing
                        : text.disableAction}
                    </Button>
                  )}
                  {pendingCleanup?.canRetry && (
                    <Button
                      variant="secondary"
                      onClick={() => handleDisable(true)}
                      disabled={isProcessing || cleanupRetryAt !== undefined}
                    >
                      {text.retryCleanup}
                    </Button>
                  )}
                </div>
              )}

              {isReady && permission === "denied" && (
                <p className="mt-3 text-sm leading-6 text-amber-700">
                  {text.deniedHelp}
                </p>
              )}
              {isReady && permission === "granted" && !hasToken && (
                <p className="mt-3 text-sm leading-6 text-neutral-500">
                  {text.missingTokenHelp}
                </p>
              )}
            </div>
          </div>
        </Card>

        <Card hover={false} className="border border-neutral-200">
          <h2 className="text-base font-semibold text-neutral-900">
            {text.analyticsTitle}
          </h2>
          <p className="mt-2 text-sm leading-6 text-neutral-600">
            {text.analyticsDescription}
          </p>
          <AnalyticsPrivacyControl
            label={text.analyticsSetting}
            enabledLabel={text.analyticsEnabled}
            disabledLabel={text.analyticsDisabled}
            disableFailure={text.analyticsDisableFailure}
            enableFailure={text.analyticsEnableFailure}
          />
          <p className="mt-2 text-sm leading-6 text-neutral-600">
            {text.analyticsCookies}
          </p>
          <p className="mt-2 text-sm leading-6 text-neutral-600">
            {text.analyticsRefusal}
          </p>
          <a
            href={`https://tools.google.com/dlpage/gaoptout?hl=${locale}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex min-h-12 w-fit items-center text-sm text-primary-700 underline"
          >
            {text.analyticsOptOutLink}
          </a>
          <Link
            href={localizePath("/privacy", locale)}
            className="mt-4 inline-flex rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-800 transition-colors hover:bg-neutral-50"
          >
            {text.privacyPolicyLink}
          </Link>
        </Card>

        <Card hover={false} className="border border-neutral-200 bg-neutral-50">
          <h2 className="text-base font-semibold text-neutral-900">
            {text.permissionPrincipleTitle}
          </h2>
          <p className="mt-2 text-sm leading-6 text-neutral-600">
            {text.permissionPrincipleDescription}
          </p>
        </Card>
      </div>
    </Container>
  );
}

function getPermissionLabel(
  permission: PermissionState,
  text: NotificationPrivacyDictionary,
): string {
  if (permission === "granted") return text.permissionStates.granted;
  if (permission === "denied") return text.permissionStates.denied;
  if (permission === "default") return text.permissionStates.default;
  return text.permissionStates.unsupported;
}

function getStatusLabel(
  status: PushNotificationStatus,
  text: NotificationPrivacyDictionary,
): string {
  if (status === "requesting-permission") {
    return text.statusMessages.requestingPermission;
  }
  if (status === "registering-service-worker") {
    return text.statusMessages.registeringServiceWorker;
  }
  if (status === "initializing-firebase") {
    return text.statusMessages.initializingFirebase;
  }
  if (status === "requesting-fcm-token") {
    return text.statusMessages.requestingFcmToken;
  }
  if (status === "saving-fcm-token") {
    return text.statusMessages.savingFcmToken;
  }
  return text.statusMessages.enabled;
}
