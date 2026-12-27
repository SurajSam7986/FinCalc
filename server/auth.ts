import { randomBytes, scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import memorystore from "memorystore";
import type { Express, RequestHandler } from "express";
import { getPool } from "./db";
import { log } from "./logger";

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;

declare module "express-session" {
  interface SessionData {
    userId?: string;
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const expectedBuffer = Buffer.from(keyHex, "hex");
  const derivedBuffer = (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer;
  if (expectedBuffer.length !== derivedBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, derivedBuffer);
}

export function setupSession(app: Express): void {
  const isProd = process.env.NODE_ENV === "production";
  const secret =
    process.env.SESSION_SECRET?.trim() ||
    (isProd ? randomBytes(32).toString("hex") : "fincalc-dev-session-secret-change-in-prod");

  if (isProd && !process.env.SESSION_SECRET?.trim()) {
    log("SESSION_SECRET not set in production; using ephemeral secret (sessions reset on restart)", "security");
  }

  const pool = getPool();
  let store: session.Store;

  if (pool) {
    const PgStore = connectPgSimple(session);
    store = new PgStore({
      pool,
      createTableIfMissing: true,
    });
  } else {
    const MemoryStore = memorystore(session);
    store = new MemoryStore({
      checkPeriod: 86_400_000, // 24h prune
    });
  }

  if (isProd) {
    app.set("trust proxy", 1);
  }

  app.use(
    session({
      name: "fincalc.sid",
      secret,
      resave: false,
      saveUninitialized: false,
      store,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      },
    }),
  );
}

export const requireAuth: RequestHandler = (req, res, next) => {
  if (!req.session?.userId) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }
  next();
};
