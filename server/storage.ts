import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import {
  type InsertUser,
  type SavedCalculation,
  type SavedCalculationInput,
  type SafeUser,
  type UpdateSavedCalculationPayload,
  type User,
  savedCalculations,
  users,
} from "@shared/schema";
import { getDb } from "./db";

export interface IStorage {
  readonly mode: "postgres" | "memory";
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  listCalculationsByUser(userId: string): Promise<SavedCalculation[]>;
  getCalculationById(id: string, userId: string): Promise<SavedCalculation | undefined>;
  createCalculation(userId: string, data: SavedCalculationInput): Promise<SavedCalculation>;
  updateCalculation(
    id: string,
    userId: string,
    patch: UpdateSavedCalculationPayload,
  ): Promise<SavedCalculation | undefined>;
  deleteCalculation(id: string, userId: string): Promise<boolean>;
  bulkCreateCalculations(
    userId: string,
    items: SavedCalculationInput[],
  ): Promise<SavedCalculation[]>;
}

export function toSafeUser(user: User): SafeUser {
  const { password: _password, ...safe } = user;
  return safe;
}

export class MemStorage implements IStorage {
  readonly mode = "memory" as const;
  private users = new Map<string, User>();
  private calculations = new Map<string, SavedCalculation>();

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const normalized = username.toLowerCase();
    return Array.from(this.users.values()).find(
      (user) => user.username.toLowerCase() === normalized,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = {
      ...insertUser,
      id,
      createdAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }

  async listCalculationsByUser(userId: string): Promise<SavedCalculation[]> {
    return Array.from(this.calculations.values())
      .filter((item) => item.userId === userId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  async getCalculationById(id: string, userId: string): Promise<SavedCalculation | undefined> {
    const item = this.calculations.get(id);
    if (!item || item.userId !== userId) return undefined;
    return item;
  }

  async createCalculation(
    userId: string,
    data: SavedCalculationInput,
  ): Promise<SavedCalculation> {
    const now = new Date();
    const item: SavedCalculation = {
      id: randomUUID(),
      userId,
      type: data.type,
      name: data.name,
      inputs: data.inputs,
      summary: data.summary,
      notes: data.notes ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.calculations.set(item.id, item);
    return item;
  }

  async updateCalculation(
    id: string,
    userId: string,
    patch: UpdateSavedCalculationPayload,
  ): Promise<SavedCalculation | undefined> {
    const existing = this.calculations.get(id);
    if (!existing || existing.userId !== userId) return undefined;

    const updated: SavedCalculation = {
      ...existing,
      name: patch.name !== undefined ? patch.name : existing.name,
      notes: patch.notes !== undefined ? patch.notes : existing.notes,
      updatedAt: new Date(),
    };
    this.calculations.set(id, updated);
    return updated;
  }

  async deleteCalculation(id: string, userId: string): Promise<boolean> {
    const existing = this.calculations.get(id);
    if (!existing || existing.userId !== userId) return false;
    return this.calculations.delete(id);
  }

  async bulkCreateCalculations(
    userId: string,
    items: SavedCalculationInput[],
  ): Promise<SavedCalculation[]> {
    const created: SavedCalculation[] = [];
    for (const data of items) {
      created.push(await this.createCalculation(userId, data));
    }
    return created;
  }
}

export class PgStorage implements IStorage {
  readonly mode = "postgres" as const;

  private get database() {
    const db = getDb();
    if (!db) {
      throw new Error("PostgreSQL database is not initialized");
    }
    return db;
  }

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await this.database.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await this.database
      .select()
      .from(users)
      .where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await this.database.insert(users).values(insertUser).returning();
    return user;
  }

  async listCalculationsByUser(userId: string): Promise<SavedCalculation[]> {
    return this.database
      .select()
      .from(savedCalculations)
      .where(eq(savedCalculations.userId, userId))
      .orderBy(desc(savedCalculations.updatedAt));
  }

  async getCalculationById(id: string, userId: string): Promise<SavedCalculation | undefined> {
    const [item] = await this.database
      .select()
      .from(savedCalculations)
      .where(and(eq(savedCalculations.id, id), eq(savedCalculations.userId, userId)));
    return item;
  }

  async createCalculation(
    userId: string,
    data: SavedCalculationInput,
  ): Promise<SavedCalculation> {
    const [item] = await this.database
      .insert(savedCalculations)
      .values({
        userId,
        type: data.type,
        name: data.name,
        inputs: data.inputs,
        summary: data.summary,
        notes: data.notes ?? null,
      })
      .returning();
    return item;
  }

  async updateCalculation(
    id: string,
    userId: string,
    patch: UpdateSavedCalculationPayload,
  ): Promise<SavedCalculation | undefined> {
    const updates: Partial<typeof savedCalculations.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (patch.name !== undefined) updates.name = patch.name;
    if (patch.notes !== undefined) updates.notes = patch.notes;

    const [updated] = await this.database
      .update(savedCalculations)
      .set(updates)
      .where(and(eq(savedCalculations.id, id), eq(savedCalculations.userId, userId)))
      .returning();
    return updated;
  }

  async deleteCalculation(id: string, userId: string): Promise<boolean> {
    const deleted = await this.database
      .delete(savedCalculations)
      .where(and(eq(savedCalculations.id, id), eq(savedCalculations.userId, userId)))
      .returning({ id: savedCalculations.id });
    return deleted.length > 0;
  }

  async bulkCreateCalculations(
    userId: string,
    items: SavedCalculationInput[],
  ): Promise<SavedCalculation[]> {
    if (items.length === 0) return [];
    return this.database
      .insert(savedCalculations)
      .values(
        items.map((data) => ({
          userId,
          type: data.type,
          name: data.name,
          inputs: data.inputs,
          summary: data.summary,
          notes: data.notes ?? null,
        })),
      )
      .returning();
  }
}

export function createStorage(): IStorage {
  if (getDb()) {
    return new PgStorage();
  }
  return new MemStorage();
}

export const storage: IStorage = createStorage();
