import { index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export type AnalyticsProperties = Record<string, string | number | boolean | null>;

export const analyticsEventsTable = pgTable(
  "analytics_events",
  {
    id: serial("id").primaryKey(),
    eventId: text("event_id").notNull(),
    userId: text("user_id"),
    anonymousId: text("anonymous_id"),
    sessionId: text("session_id").notNull(),
    eventName: text("event_name").notNull(),
    eventVersion: integer("event_version").notNull().default(1),
    platform: text("platform").notNull(),
    screen: text("screen"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
    properties: jsonb("properties").$type<AnalyticsProperties>().notNull().default({}),
  },
  (table) => ({
    eventIdUnique: uniqueIndex("analytics_events_event_id_unique").on(table.eventId),
    eventNameIndex: index("analytics_events_event_name_idx").on(table.eventName),
    occurredAtIndex: index("analytics_events_occurred_at_idx").on(table.occurredAt),
    userIdIndex: index("analytics_events_user_id_idx").on(table.userId),
    anonymousIdIndex: index("analytics_events_anonymous_id_idx").on(table.anonymousId),
  }),
);

export type AnalyticsEvent = typeof analyticsEventsTable.$inferSelect;