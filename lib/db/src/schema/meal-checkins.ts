import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";

export const mealCheckinsTable = pgTable("meal_checkins", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),   // Clerk user ID — nullable for pre-scoping rows
  mealId: integer("meal_id").notNull(),
  aligned: boolean("aligned").notNull(),
  loggedAt: timestamp("logged_at").defaultNow(),
});

export type MealCheckin = typeof mealCheckinsTable.$inferSelect;
