import { customFetch } from "./custom-fetch";

export const ANALYTICS_EVENT_NAMES = [
  "landing_viewed",
  "signup_started",
  "signup_completed",
  "onboarding_started",
  "onboarding_completed",
  "activation_completed",
  "session_started",
  "page_viewed",
  "mission_viewed",
  "mission_started",
  "mission_completed",
  "directive_viewed",
  "training_logged",
  "nutrition_logged",
  "recovery_checkin_completed",
  "alignment_viewed",
  "coach_viewed",
  "coach_message_sent",
  "squad_viewed",
  "squad_joined",
  "paywall_viewed",
  "checkout_started",
  "checkout_completed",
  "subscription_active",
  "subscription_cancelled",
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[number];
export type AnalyticsProperties = Record<string, string | number | boolean | null>;
export type AnalyticsPlatform = "web" | "mobile";

const ANONYMOUS_ID_KEY = "vital_sync_analytics_anonymous_id";
const EVENT_VERSION = 1;

let runtimeAnonymousId: string | undefined;
let runtimeSessionId: string | undefined;
let anonymousIdPromise: Promise<string> | undefined;

export interface AnalyticsStorageAdapter {
  getItem(key: string): Promise<string | null> | string | null;
  setItem(key: string, value: string): Promise<void> | void;
}

let analyticsStorage: AnalyticsStorageAdapter | undefined;

/**
 * Lets native applications provide durable storage without coupling the shared
 * API client to a React Native storage package.
 */
export function setAnalyticsStorage(storage: AnalyticsStorageAdapter | null) {
  analyticsStorage = storage ?? undefined;
  runtimeAnonymousId = undefined;
  anonymousIdPromise = undefined;
}

export function normalizeAnalyticsCategory(value: string, fallback = "other") {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

  return /^[a-z][a-z0-9_]{0,39}$/.test(normalized) ? normalized : fallback;
}

function createUuid() {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // Use the non-cryptographic fallback in runtimes without Web Crypto.
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    const value = character === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

async function getAnonymousId() {
  if (runtimeAnonymousId) return runtimeAnonymousId;
  if (anonymousIdPromise) return anonymousIdPromise;

  anonymousIdPromise = (async () => {
    try {
      const stored = analyticsStorage
        ? await analyticsStorage.getItem(ANONYMOUS_ID_KEY)
        : typeof window !== "undefined"
          ? window.localStorage.getItem(ANONYMOUS_ID_KEY)
          : null;
      if (stored) {
        runtimeAnonymousId = stored;
        return stored;
      }
    } catch {
      // Continue with an in-memory anonymous ID when storage is unavailable.
    }

    runtimeAnonymousId = createUuid();
    try {
      if (analyticsStorage) {
        await analyticsStorage.setItem(ANONYMOUS_ID_KEY, runtimeAnonymousId);
      } else if (typeof window !== "undefined") {
        window.localStorage.setItem(ANONYMOUS_ID_KEY, runtimeAnonymousId);
      }
    } catch {
      // Analytics must never block the product when storage is unavailable.
    }
    return runtimeAnonymousId;
  })();

  return anonymousIdPromise;
}

function getSessionId() {
  runtimeSessionId ??= createUuid();
  return runtimeSessionId;
}

function getDefaultPlatform(): AnalyticsPlatform {
  return typeof window === "undefined" ? "mobile" : "web";
}

function getDefaultScreen() {
  if (typeof window === "undefined") return undefined;
  return window.location.pathname.slice(0, 80);
}

export interface TrackAnalyticsEventOptions {
  platform?: AnalyticsPlatform;
  screen?: string;
}

/**
 * Fire-and-forget product analytics. Collection failures are deliberately
 * swallowed so analytics can never block a product action or screen render.
 */
export async function trackAnalyticsEvent(
  eventName: AnalyticsEventName,
  properties: AnalyticsProperties = {},
  options: TrackAnalyticsEventOptions = {},
): Promise<boolean> {
  const payload = {
    eventId: createUuid(),
    eventName,
    eventVersion: EVENT_VERSION,
    anonymousId: await getAnonymousId(),
    sessionId: getSessionId(),
    platform: options.platform ?? getDefaultPlatform(),
    ...(options.screen || getDefaultScreen()
      ? { screen: (options.screen ?? getDefaultScreen())?.slice(0, 80) }
      : {}),
    occurredAt: new Date().toISOString(),
    properties,
  };

  return customFetch<{ accepted: boolean }>("/api/analytics/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
    .then((response) => response.accepted)
    .catch(() => false);
}