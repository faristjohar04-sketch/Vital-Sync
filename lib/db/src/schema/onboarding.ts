import { pgTable, serial, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const onboardingTable = pgTable("onboarding", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),

  // Step 1 — Primary goal
  primaryGoal: text("primary_goal"),
  // lose_weight | build_muscle | improve_endurance | improve_flexibility | general_fitness | athletic_performance

  // Step 2 — Experience level
  experienceLevel: text("experience_level"),
  // beginner | intermediate | advanced

  // Step 3 — Training frequency
  trainingFrequency: text("training_frequency"),
  // 1_2x | 3_4x | 5_6x | daily

  // Step 4 — Training style
  trainingStyle: text("training_style"),
  // weights | bodyweight | cardio | mixed | yoga_mobility

  // Step 5 — Equipment access
  equipment: text("equipment"),
  // none | minimal | home_gym | full_gym

  // Step 6 — Nutrition goal
  nutritionGoal: text("nutrition_goal"),
  // lose_fat | maintain | build_muscle | athletic_performance

  // Step 7 — Activity level (outside training)
  activityLevel: text("activity_level"),
  // sedentary | lightly_active | moderately_active | very_active

  // Step 8 — Recovery priority
  recoveryPriority: text("recovery_priority"),
  // sleep | stress | active_recovery | flexibility

  // Step 9 — Preferences
  preferredWorkoutTime: text("preferred_workout_time"),
  // morning | afternoon | evening | any
  injuryNotes: text("injury_notes"),

  // Completion flag
  completed: boolean("completed").default(false).notNull(),
  completedAt: timestamp("completed_at"),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
