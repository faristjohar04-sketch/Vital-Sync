import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";

export const userGoalsTable = pgTable("user_goals", {
  id: serial("id").primaryKey(),
  proteinTarget: integer("protein_target").notNull().default(150),
  waterTarget: integer("water_target").notNull().default(64),
  // Stage 1: optional calorie target — null means calorie adherence excluded from alignment
  calorieTarget: integer("calorie_target"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UserGoals = typeof userGoalsTable.$inferSelect;
