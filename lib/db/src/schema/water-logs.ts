import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const waterLogsTable = pgTable("water_logs", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),   // Clerk user ID — nullable for pre-scoping rows
  amount: integer("amount").notNull(),
  loggedAt: timestamp("logged_at").defaultNow(),
});

export type WaterLog = typeof waterLogsTable.$inferSelect;
