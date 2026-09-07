import { useCallback, useEffect, useState } from "react";

type PermissionState = "unsupported" | "default" | "granted" | "denied";
const VAPID_PUBLIC_KEY_STORAGE = "vitalsync_vapid_public_key";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function bufferToUrlBase64(value: ArrayBuffer | ArrayBufferView) {
  const bytes = value instanceof ArrayBuffer
    ? new Uint8Array(value)
    : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function getStoredVapidPublicKey() {
  try {
    return window.localStorage.getItem(VAPID_PUBLIC_KEY_STORAGE);
  } catch {
    return null;
  }
}

function storeVapidPublicKey(publicKey: string | null) {
  try {
    if (publicKey) {
      window.localStorage.setItem(VAPID_PUBLIC_KEY_STORAGE, publicKey);
    } else {
      window.localStorage.removeItem(VAPID_PUBLIC_KEY_STORAGE);
    }
  } catch {
    // The subscription's applicationServerKey remains the source of truth
    // when browser storage is unavailable.
  }
}

function getSubscriptionVapidPublicKey(subscription: PushSubscription) {
  try {
    const applicationServerKey = subscription.options.applicationServerKey;
    return applicationServerKey
      ? bufferToUrlBase64(applicationServerKey as ArrayBuffer | ArrayBufferView)
      : null;
  } catch {
    return null;
  }
}

async function removeServerSubscription(endpoint: string) {
  try {
    await fetch("/api/push/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint }),
    });
  } catch {
    // The browser subscription is still replaced locally. The old server row
    // will be cleaned up when delivery receives its invalid-subscription code.
  }
}

async function getVapidPublicKey() {
  const keyRes = await fetch("/api/push/vapid-public-key");
  if (!keyRes.ok) throw new Error("Push notifications are not configured.");
  const payload = (await keyRes.json()) as { publicKey?: unknown };
  if (typeof payload.publicKey !== "string" || payload.publicKey.length === 0) {
    throw new Error("Push configuration returned an invalid public key.");
  }
  return payload.publicKey;
}

async function registerSubscription(subscription: PushSubscription, publicKey: string) {
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) {
    throw new Error("Browser returned an incomplete push subscription.");
  }

  const response = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
    }),
  });
  if (!response.ok) throw new Error("Push subscription could not be saved.");
  storeVapidPublicKey(publicKey);
}

async function syncSubscription(
  registration: ServiceWorkerRegistration,
  publicKey: string,
  createIfMissing: boolean,
) {
  let subscription = await registration.pushManager.getSubscription();
  let staleEndpoint: string | null = null;

  if (subscription) {
    const subscriptionKey = getSubscriptionVapidPublicKey(subscription);
    const storedKey = getStoredVapidPublicKey();
    const knownKey = subscriptionKey ?? storedKey;
    const isStale = knownKey ? knownKey !== publicKey : true;

    if (isStale) {
      if (!createIfMissing) return false;
      staleEndpoint = subscription.endpoint;
      await subscription.unsubscribe();
      subscription = null;
    }
  }

  if (!subscription) {
    if (!createIfMissing) return false;
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  await registerSubscription(subscription, publicKey);
  if (staleEndpoint && staleEndpoint !== subscription.endpoint) {
    await removeServerSubscription(staleEndpoint);
  }
  return true;
}

export function usePushNotifications() {
  const supported = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
  const [permission, setPermission] = useState<PermissionState>(
    supported ? (Notification.permission as PermissionState) : "unsupported"
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!supported) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});

    navigator.serviceWorker.ready.then(async (registration) => {
      const publicKey = await getVapidPublicKey();
      const existing = await registration.pushManager.getSubscription();
      if (!existing) {
        const storedKey = getStoredVapidPublicKey();
        const shouldResumeMigration = Boolean(
          storedKey
          && storedKey !== publicKey
          && Notification.permission === "granted",
        );
        setIsSubscribed(
          shouldResumeMigration
            ? await syncSubscription(registration, publicKey, true)
            : false,
        );
        return;
      }

      const subscriptionKey = getSubscriptionVapidPublicKey(existing);
      const storedKey = getStoredVapidPublicKey();
      const knownKey = subscriptionKey ?? storedKey;
      const isStale = knownKey ? knownKey !== publicKey : true;
      const synced = await syncSubscription(
        registration,
        publicKey,
        isStale && Notification.permission === "granted",
      );
      setIsSubscribed(synced);
    }).catch(() => {});
  }, [supported]);

  const subscribe = useCallback(async () => {
    if (!supported) return;
    setIsLoading(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm as PermissionState);
      if (perm !== "granted") return;

      const publicKey = await getVapidPublicKey();
      const registration = await navigator.serviceWorker.ready;
      setIsSubscribed(await syncSubscription(registration, publicKey, true));
    } finally {
      setIsLoading(false);
    }
  }, [supported]);

  return { supported, permission, isSubscribed, isLoading, subscribe };
}
