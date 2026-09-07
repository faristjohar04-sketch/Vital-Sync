import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const userGoalsTable = pgTable("user_goals", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),   // Clerk user ID — nullable for pre-scoping rows
  proteinTarget: integer("protein_target").notNull().default(150),
  waterTarget: integer("water_target").notNull().default(64),
  calorieTarget: integer("calorie_target"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UserGoals = typeof userGoalsTable.$inferSelect;
