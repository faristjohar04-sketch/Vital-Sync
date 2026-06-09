import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const squadsTable = pgTable("squads", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  memberCount: integer("member_count").notNull().default(25),
  description: text("description").notNull().default(""),
  color: text("color").notNull().default("primary"),
  createdAt: timestamp("created_at").defaultNow(),
});

export type Squad = typeof squadsTable.$inferSelect;
