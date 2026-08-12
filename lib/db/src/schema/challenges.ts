import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const challengesTable = pgTable("challenges", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),   // Clerk user ID — nullable for pre-scoping rows
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  enrolled: boolean("enrolled").notNull().default(false),
  completedDays: integer("completed_days").notNull().default(0),
  totalDays: integer("total_days").notNull().default(30),
  createdAt: timestamp("created_at").defaultNow(),
});

export const challengeDaysTable = pgTable("challenge_days", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),   // Clerk user ID — nullable for pre-scoping rows
  challengeId: integer("challenge_id").notNull(),
  day: integer("day").notNull(),
  title: text("title").notNull(),
  completed: boolean("completed").notNull().default(false),
});

export const insertChallengeSchema = createInsertSchema(challengesTable).omit({ id: true, createdAt: true });
export type InsertChallenge = z.infer<typeof insertChallengeSchema>;
export type Challenge = typeof challengesTable.$inferSelect;
export type ChallengeDay = typeof challengeDaysTable.$inferSelect;
