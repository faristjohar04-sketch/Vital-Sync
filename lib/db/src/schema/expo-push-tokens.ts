import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const expoPushTokensTable = pgTable("expo_push_tokens", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow(),
});

export type ExpoPushToken = typeof expoPushTokensTable.$inferSelect;
