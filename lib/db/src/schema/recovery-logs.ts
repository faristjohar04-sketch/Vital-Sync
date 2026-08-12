import { pgTable, serial, text, real, boolean, timestamp } from "drizzle-orm/pg-core";

export const recoveryLogsTable = pgTable("recovery_logs", {
  id: serial("id").primaryKey(),
  date: text("date").notNull(),
  sleepHours: real("sleep_hours"),
  morningFeel: text("morning_feel"),
  mobilityCompleted: boolean("mobility_completed").notNull().default(false),
  mobilityXpAwarded: boolean("mobility_xp_awarded").notNull().default(false),
  // Stage 1 additions — nullable so existing rows remain valid
  energy: text("energy"),   // "low" | "normal" | "high"
  soreness: text("soreness"), // "low" | "moderate" | "high"
  stress: text("stress"),    // "low" | "moderate" | "high"
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type RecoveryLog = typeof recoveryLogsTable.$inferSelect;
