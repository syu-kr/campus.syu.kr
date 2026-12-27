"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/app/components/Button";
import { useDictionary } from "@/app/components/LocaleProvider";

interface NotificationPayload {
  title: string;
  body: string;
  icon?: string;
  url?: string;
}

let notificationSetter: ((payload: NotificationPayload) => void) | null = null;

export function setNotificationHandler(payload: NotificationPayload) {
  if (notificationSetter) {
    notificationSetter(payload);
  }
}

export function NotificationModal() {
  const dictionary = useDictionary();
  const labels = dictionary.labels;
  const [notification, setNotification] = useState<NotificationPayload | null>(
    null,
  );
  const [isVisible, setIsVisible] = useState(false);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    notificationSetter = (payload) => {
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }

      setNotification(payload);
      setIsVisible(true);
      hideTimeoutRef.current = setTimeout(() => {
        setIsVisible(false);
        hideTimeoutRef.current = null;
      }, 5000);
    };

    return () => {
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }
      notificationSetter = null;
    };
  }, []);

  useEffect(() => {
    if (!isVisible) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsVisible(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isVisible]);

  const handleClose = () => {
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
    setIsVisible(false);
  };

  if (!isVisible || !notification) return null;

  const content = (
    <>
      {notification.icon && (
        <Image
          src={notification.icon}
          alt={`${notification.title} ${labels.notificationIconAltSuffix}`}
          width={48}
          height={48}
          className="size-12 shrink-0 rounded-lg"
          loading="lazy"
        />
      )}
      <div className="min-w-0 flex-1 break-words">
        <h3 id="notification-title" className="font-semibold text-neutral-900">
          {notification.title}
        </h3>
        <p className="mt-1 text-sm text-neutral-600">{notification.body}</p>
      </div>
    </>
  );

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-4"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className="pointer-events-auto flex w-full max-w-md flex-col gap-2 rounded-card bg-white p-4 shadow-2xl animate-in slide-in-from-bottom-5">
        {notification.url ? (
          <a
            href={notification.url}
            onClick={handleClose}
            aria-label={notification.title}
            className="flex min-h-12 items-start gap-4 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
          >
            {content}
          </a>
        ) : (
          <div className="flex items-start gap-4">{content}</div>
        )}
        <Button variant="ghost" className="self-end" onClick={handleClose}>
          {labels.close}
        </Button>
      </div>
    </div>
  );
}
