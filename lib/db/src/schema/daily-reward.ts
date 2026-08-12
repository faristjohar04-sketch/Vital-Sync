import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const dailyRewardTable = pgTable("daily_reward", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),   // Clerk user ID — nullable for pre-scoping rows
  loginDay: integer("login_day").notNull().default(1),
  loginStreak: integer("login_streak").notNull().default(0),
  lastClaimDate: text("last_claim_date"),
  createdAt: timestamp("created_at").defaultNow(),
});

export type DailyReward = typeof dailyRewardTable.$inferSelect;
