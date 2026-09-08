import { date, index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export type DirectiveSnapshot = {
  alignmentScore: number | null;
  trainingScore: number | null;
  nutritionScore: number | null;
  recoveryScore: number | null;
  confidence: "HIGH_CONFIDENCE" | "PARTIAL_DATA" | "LOW_DATA";
};

export const directivesTable = pgTable("directives", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  date: date("date", { mode: "string" }).notNull(),
  directive: text("directive").notNull(),
  reason: text("reason").notNull(),
  primaryPillar: text("primary_pillar").notNull(),
  confidence: text("confidence").notNull(),
  snapshot: jsonb("snapshot").$type<DirectiveSnapshot>().notNull(),
  primaryMissionId: integer("primary_mission_id"),
  generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  userDateUnique: uniqueIndex("directives_user_date_unique").on(table.userId, table.date),
  userDateIndex: index("directives_user_date_idx").on(table.userId, table.date),
  primaryMissionIndex: index("directives_primary_mission_id_idx").on(table.primaryMissionId),
}));

export const insertDirectiveSchema = createInsertSchema(directivesTable).omit({
  id: true, createdAt: true, updatedAt: true, generatedAt: true,
});
export type InsertDirective = z.infer<typeof insertDirectiveSchema>;
export type Directive = typeof directivesTable.$inferSelect;