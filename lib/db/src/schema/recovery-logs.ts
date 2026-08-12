import { pgTable, serial, text, real, boolean, timestamp } from "drizzle-orm/pg-core";

export const recoveryLogsTable = pgTable("recovery_logs", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),   // Clerk user ID — nullable for pre-scoping rows
  date: text("date").notNull(),
  sleepHours: real("sleep_hours"),
  morningFeel: text("morning_feel"),
  mobilityCompleted: boolean("mobility_completed").notNull().default(false),
  mobilityXpAwarded: boolean("mobility_xp_awarded").notNull().default(false),
  energy: text("energy"),   // "low" | "normal" | "high"
  soreness: text("soreness"), // "low" | "moderate" | "high"
  stress: text("stress"),    // "low" | "moderate" | "high"
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type RecoveryLog = typeof recoveryLogsTable.$inferSelect;
