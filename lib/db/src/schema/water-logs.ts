import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";

export const waterLogsTable = pgTable("water_logs", {
  id: serial("id").primaryKey(),
  amount: integer("amount").notNull(),
  loggedAt: timestamp("logged_at").defaultNow(),
});

export type WaterLog = typeof waterLogsTable.$inferSelect;
