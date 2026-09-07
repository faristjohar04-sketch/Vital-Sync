import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const profileTable = pgTable("profile", {
  id: serial("id").primaryKey(),
  // Per-user scoping — Clerk user ID. Nullable for historical rows that predate multi-user support.
  clerkId: text("clerk_id").unique(),
  name: text("name").notNull().default("Warrior"),
  email: text("email").notNull().default("warrior@vitalsync.app"),
  xp: integer("xp").notNull().default(0),
  level: integer("level").notNull().default(1),
  rank: text("rank").notNull().default("Civilian"),
  streak: integer("streak").notNull().default(0),
  bestStreak: integer("best_streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  completedMissions: integer("completed_missions").notNull().default(0),
  completedChallenges: integer("completed_challenges").notNull().default(0),
  disciplineScore: integer("discipline_score").notNull().default(0),
  totalWorkoutsLogged: integer("total_workouts_logged").notNull().default(0),
  totalMealsLogged: integer("total_meals_logged").notNull().default(0),
  lastMissionDate: text("last_mission_date"),
  streakFreezeUsedAt: text("streak_freeze_used_at"),
  firstBreakWarnSentStreak: integer("first_break_warn_sent_streak"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertProfileSchema = createInsertSchema(profileTable).omit({ id: true, createdAt: true });
export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type Profile = typeof profileTable.$inferSelect;
