import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const userSquadTable = pgTable("user_squad", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),   // Clerk user ID — nullable for pre-scoping rows
  squadId: integer("squad_id").notNull(),
  role: text("role").notNull().default("member"),
  status: text("status").notNull().default("active"),
  joinedAt: timestamp("joined_at").defaultNow(),
});

export type UserSquad = typeof userSquadTable.$inferSelect;
