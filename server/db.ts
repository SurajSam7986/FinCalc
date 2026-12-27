import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "@shared/schema";

let poolInstance: Pool | null = null;
let dbInstance: NeonDatabase<typeof schema> | null = null;

export function getDatabaseUrl(): string | undefined {
  const url = process.env.DATABASE_URL?.trim();
  return url && url.length > 0 ? url : undefined;
}

export function getDb(): NeonDatabase<typeof schema> | null {
  if (dbInstance) return dbInstance;
  const databaseUrl = getDatabaseUrl();
  if (!databaseUrl) return null;

  neonConfig.webSocketConstructor = ws;
  poolInstance = new Pool({ connectionString: databaseUrl });
  dbInstance = drizzle({ client: poolInstance, schema });
  return dbInstance;
}

export function getPool(): Pool | null {
  if (!poolInstance && getDatabaseUrl()) {
    getDb();
  }
  return poolInstance;
}

export async function closeDb(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
    dbInstance = null;
  }
}
