import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const expoPushTokensTable = pgTable("expo_push_tokens", {
  id: serial("id").primaryKey(),
  // Nullable for tokens registered before scheduled mobile warnings were
  // user-scoped. Unowned historical tokens are intentionally not targeted.
  userId: text("user_id"),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow(),
});

export type ExpoPushToken = typeof expoPushTokensTable.$inferSelect;
