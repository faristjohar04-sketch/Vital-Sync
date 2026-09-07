import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";

export const bossBattlesTable = pgTable("boss_battles", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),   // Clerk user ID — nullable for pre-scoping rows
  title: text("title").notNull(),
  description: text("description").notNull(),
  objective: text("objective").notNull(),
  xpReward: integer("xp_reward").notNull().default(500),
  badgeName: text("badge_name").notNull(),
  durationDays: integer("duration_days").notNull().default(7),
  enrolled: boolean("enrolled").notNull().default(false),
  completedDays: integer("completed_days").notNull().default(0),
  status: text("status").notNull().default("available"),
  lastCheckIn: text("last_check_in"),
  startedAt: timestamp("started_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export type BossBattle = typeof bossBattlesTable.$inferSelect;
