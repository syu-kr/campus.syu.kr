import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getMessaging, onMessage, Messaging } from "firebase/messaging";
import { setNotificationHandler } from "@/app/components/NotificationModal";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

if (
  Object.values(firebaseConfig).some((value) => !value)
) {
  throw new Error("Firebase client config is incomplete");
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

let messaging: Messaging | null = null;
let messagingInitializationFailure: { error: unknown } | undefined;
let foregroundListenerRegistered = false;

if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  try {
    messaging = getMessaging(app);
  } catch (error) {
    // Keep Auth usable even when Messaging cannot initialize.
    messagingInitializationFailure = { error };
  }
}

export { auth, messaging, messagingInitializationFailure };

export function setupForegroundNotifications(canReceive = () => true) {
  if (!messaging) return;

  if (foregroundListenerRegistered) {
    return;
  }

  onMessage(messaging, (payload) => {
    if (canReceive() && payload.notification) {
      const notification = {
        title: payload.notification.title || "",
        body: payload.notification.body || "",
        icon: payload.notification.icon,
        url: payload.data?.url,
      };
      setNotificationHandler(notification);
    }
  });

  foregroundListenerRegistered = true;
}
