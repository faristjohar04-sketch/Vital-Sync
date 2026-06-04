import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const dailyRewardTable = pgTable("daily_reward", {
  id: serial("id").primaryKey(),
  loginDay: integer("login_day").notNull().default(1),
  loginStreak: integer("login_streak").notNull().default(0),
  lastClaimDate: text("last_claim_date"),
  createdAt: timestamp("created_at").defaultNow(),
});

export type DailyReward = typeof dailyRewardTable.$inferSelect;
