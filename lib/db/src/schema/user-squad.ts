import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";

export const userSquadTable = pgTable("user_squad", {
  id: serial("id").primaryKey(),
  squadId: integer("squad_id").notNull(),
  joinedAt: timestamp("joined_at").defaultNow(),
});

export type UserSquad = typeof userSquadTable.$inferSelect;
