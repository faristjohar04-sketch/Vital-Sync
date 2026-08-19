import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const squadsTable = pgTable("squads", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  // A legacy cache only. API responses derive the true count from memberships.
  memberCount: integer("member_count").notNull().default(0),
  description: text("description").notNull().default(""),
  color: text("color").notNull().default("primary"),
  ownerId: text("owner_id"),
  privacy: text("privacy").notNull().default("public"),
  joinMethod: text("join_method").notNull().default("open"),
  joinCode: text("join_code"),
  status: text("status").notNull().default("active"),
  maxMembers: integer("max_members").notNull().default(50),
  createdAt: timestamp("created_at").defaultNow(),
});

export type Squad = typeof squadsTable.$inferSelect;
