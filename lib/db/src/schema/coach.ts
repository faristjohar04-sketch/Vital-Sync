import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const coachMessagesTable = pgTable("coach_messages", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),   // Clerk user ID — nullable for pre-scoping rows
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCoachMessageSchema = createInsertSchema(coachMessagesTable).omit({ id: true, createdAt: true });
export type InsertCoachMessage = z.infer<typeof insertCoachMessageSchema>;
export type CoachMessage = typeof coachMessagesTable.$inferSelect;
