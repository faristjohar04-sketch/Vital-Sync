import { sql } from "drizzle-orm";
import { pgTable, serial, text, integer, boolean, timestamp, index, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const missionsTable = pgTable("missions", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),   // Clerk user ID — nullable for pre-scoping rows
  title: text("title").notNull(),
  description: text("description").notNull(),
  xpReward: integer("xp_reward").notNull().default(50),
  completed: boolean("completed").notNull().default(false),
  date: text("date").notNull(),
  category: text("category").notNull().default("general"),
  directiveId: integer("directive_id"),
  isPrimary: boolean("is_primary").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  primaryUserDateUnique: uniqueIndex("missions_primary_user_date_unique")
    .on(table.userId, table.date)
    .where(sql`${table.userId} is not null and ${table.isPrimary} = true`),
  directiveIndex: index("missions_directive_id_idx").on(table.directiveId),
}));

export const insertMissionSchema = createInsertSchema(missionsTable).omit({ id: true, createdAt: true });
export type InsertMission = z.infer<typeof insertMissionSchema>;
export type Mission = typeof missionsTable.$inferSelect;
