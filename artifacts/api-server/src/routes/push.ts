import { Router } from "express";
import webpush from "web-push";
import { db, pushSubscriptionsTable, expoPushTokensTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY;
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY;
const VAPID_SUBJECT = process.env.VAPID_SUBJECT ?? "mailto:admin@vitalsync.app";

export const pushEnabled = Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);

if (pushEnabled) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY!, VAPID_PRIVATE_KEY!);
}

/**
 * Sends a push notification to all registered subscriptions.
 * Used by the server-side reminder scheduler (no per-user context available there).
 * Expired/invalid subscriptions are automatically cleaned up.
 */
export async function sendPushToAll(payload: { title: string; body: string; tag?: string }) {
  if (!pushEnabled) return;
  const subs = await db.select().from(pushSubscriptionsTable);
  await sendPushToSubscriptions(subs, payload);
}

/** Sends a web push only to subscriptions owned by one user. */
export async function sendPushToUser(
  userId: string,
  payload: { title: string; body: string; tag?: string },
) {
  if (!pushEnabled) return;
  const subs = await db
    .select()
    .from(pushSubscriptionsTable)
    .where(eq(pushSubscriptionsTable.userId, userId));
  await sendPushToSubscriptions(subs, payload);
}

async function sendPushToSubscriptions(
  subs: Array<{ id: number; endpoint: string; p256dh: string; auth: string }>,
  payload: { title: string; body: string; tag?: string },
) {
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(payload)
        );
      } catch (err: any) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await db.delete(pushSubscriptionsTable).where(eq(pushSubscriptionsTable.id, sub.id));
        }
      }
    })
  );
}

/** Send a push notification to all registered Expo (mobile) push tokens. */
export async function sendExpoPushToAll(payload: { title: string; body: string }) {
  const rows = await db.select().from(expoPushTokensTable);
  await sendExpoPushToRows(rows, payload);
}

/** Sends a mobile push only to Expo tokens owned by one user. */
export async function sendExpoPushToUser(userId: string, payload: { title: string; body: string }) {
  const rows = await db
    .select()
    .from(expoPushTokensTable)
    .where(eq(expoPushTokensTable.userId, userId));
  await sendExpoPushToRows(rows, payload);
}

async function sendExpoPushToRows(
  rows: Array<{ token: string; userId?: string | null }>,
  payload: { title: string; body: string },
) {
  if (rows.length === 0) return;

  const messages = rows.map((row) => ({
    to: row.token,
    title: payload.title,
    body: payload.body,
    sound: "default" as const,
  }));

  try {
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
      },
      body: JSON.stringify(messages),
    });

    if (!response.ok) {
      console.error("Expo push send failed:", response.status, await response.text());
      return;
    }

    // Check for per-token errors and remove invalid tokens
    const result = (await response.json()) as { data?: Array<{ status: string; details?: { error?: string } }> };
    if (result.data) {
      await Promise.all(
        result.data.map(async (item, i) => {
          if (
            item.status === "error" &&
            (item.details?.error === "DeviceNotRegistered" ||
              item.details?.error === "InvalidCredentials")
          ) {
            await db
              .delete(expoPushTokensTable)
              .where(eq(expoPushTokensTable.token, rows[i].token));
          }
        })
      );
    }
  } catch (err) {
    console.error("Expo push send error:", err);
  }
}

// Public endpoint — no auth enforced (excluded via PUBLIC_PATHS in requireAuth)
router.get("/push/vapid-public-key", (_req, res) => {
  if (!pushEnabled) {
    res.status(503).json({ error: "Push notifications are not configured." });
    return;
  }
  res.json({ publicKey: VAPID_PUBLIC_KEY });
});

router.post("/push/subscribe", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const { endpoint, keys } = req.body ?? {};
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    res.status(400).json({ error: "Invalid push subscription payload." });
    return;
  }

  const [created] = await db
    .insert(pushSubscriptionsTable)
    .values({
      userId,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
    })
    .onConflictDoNothing({ target: pushSubscriptionsTable.endpoint })
    .returning();

  if (created) {
    res.json({ subscribed: true });
    return;
  }

  const [existing] = await db
    .select()
    .from(pushSubscriptionsTable)
    .where(eq(pushSubscriptionsTable.endpoint, endpoint))
    .limit(1);

  if (!existing || existing.userId !== userId) {
    res.status(409).json({ error: "Push subscription belongs to another account." });
    return;
  }

  await db
    .update(pushSubscriptionsTable)
    .set({ p256dh: keys.p256dh, auth: keys.auth })
    .where(and(
      eq(pushSubscriptionsTable.id, existing.id),
      eq(pushSubscriptionsTable.userId, userId),
    ));

  res.json({ subscribed: true });
});

router.post("/push/unsubscribe", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const { endpoint } = req.body ?? {};
  if (!endpoint) {
    res.status(400).json({ error: "Missing endpoint." });
    return;
  }
  await db
    .delete(pushSubscriptionsTable)
    .where(and(
      eq(pushSubscriptionsTable.endpoint, endpoint),
      eq(pushSubscriptionsTable.userId, userId),
    ));
  res.json({ subscribed: false });
});

/** Register an Expo push token from the mobile app. */
router.post("/push/expo-token", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const { token } = req.body ?? {};
  if (!token || typeof token !== "string") {
    res.status(400).json({ error: "Missing or invalid token." });
    return;
  }

  const [existing] = await db
    .select()
    .from(expoPushTokensTable)
    .where(eq(expoPushTokensTable.token, token))
    .limit(1);

  if (existing) {
    if (existing.userId !== userId) {
      await db
        .update(expoPushTokensTable)
        .set({ userId })
        .where(eq(expoPushTokensTable.id, existing.id));
    }
    res.json({ registered: true });
    return;
  }

  await db.insert(expoPushTokensTable).values({ token, userId });
  res.json({ registered: true });
});

/** Unregister an Expo push token (e.g. on sign-out or notification disable). */
router.delete("/push/expo-token", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const { token } = req.body ?? {};
  if (!token) {
    res.status(400).json({ error: "Missing token." });
    return;
  }
  await db
    .delete(expoPushTokensTable)
    .where(and(eq(expoPushTokensTable.token, token), eq(expoPushTokensTable.userId, userId)));
  res.json({ registered: false });
});

export default router;
