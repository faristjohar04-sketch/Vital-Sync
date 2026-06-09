import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";

export const userGoalsTable = pgTable("user_goals", {
  id: serial("id").primaryKey(),
  proteinTarget: integer("protein_target").notNull().default(150),
  waterTarget: integer("water_target").notNull().default(64),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UserGoals = typeof userGoalsTable.$inferSelect;
