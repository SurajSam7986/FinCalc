import { sql } from "drizzle-orm";
import { jsonb, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { calculatorTypeSchema } from "./finance";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const savedCalculations = pgTable("saved_calculations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  name: text("name").notNull(),
  inputs: jsonb("inputs").$type<Record<string, unknown>>().notNull(),
  summary: jsonb("summary").$type<Record<string, string | number>>().notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const authCredentialsSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(32, "Username must be at most 32 characters")
    .regex(/^[a-zA-Z0-9_.-]+$/, "Use only letters, numbers, dots, hyphens, or underscores"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const savedCalculationInputSchema = z.object({
  type: calculatorTypeSchema,
  name: z.string().trim().min(1, "Name is required").max(80, "Name is too long"),
  inputs: z.record(z.unknown()),
  summary: z.record(z.union([z.string(), z.number()])),
  notes: z.string().max(500).optional(),
});

export const updateSavedCalculationSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  notes: z.string().max(500).optional().nullable(),
});

export const bulkImportCalculationsSchema = z.object({
  items: z.array(savedCalculationInputSchema).max(100),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type SafeUser = Omit<User, "password">;
export type SavedCalculation = typeof savedCalculations.$inferSelect;
export type SavedCalculationInput = z.infer<typeof savedCalculationInputSchema>;
export type UpdateSavedCalculationPayload = z.infer<typeof updateSavedCalculationSchema>;
