import type { Express, Request, Response, NextFunction } from "express";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import {
  DEPOSIT_TDS,
  EQUITY_MF_TAX,
  NEW_TAX_REGIME_FY2627,
  SMALL_SAVINGS_RATES_Q3_FY2627,
  TAX_SLAB_OPTIONS,
  TAX_YEAR_LABEL,
} from "@shared/constants/taxRates";
import {
  calculatorTypeSchema,
  runCalculator,
} from "@shared/finance";
import {
  authCredentialsSchema,
  bulkImportCalculationsSchema,
  savedCalculationInputSchema,
  updateSavedCalculationSchema,
} from "@shared/schema";
import { hashPassword, requireAuth, verifyPassword } from "./auth";
import { storage as defaultStorage, toSafeUser, type IStorage } from "./storage";

function formatZodError(error: ZodError): string {
  return error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
}

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function registerRoutes(app: Express, storage: IStorage = defaultStorage): void {
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many authentication attempts. Please try again later." },
  });

  // Health probe
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      storage: storage.mode,
      taxYear: TAX_YEAR_LABEL,
      timestamp: new Date().toISOString(),
    });
  });

  // Centralized India FY 2026-27 tax & small savings rates
  app.get("/api/rates", (_req, res) => {
    res.set("Cache-Control", "public, max-age=3600");
    res.json({
      taxYear: TAX_YEAR_LABEL,
      equityMutualFunds: EQUITY_MF_TAX,
      depositTds: DEPOSIT_TDS,
      newTaxRegime: NEW_TAX_REGIME_FY2627,
      taxSlabOptions: TAX_SLAB_OPTIONS,
      smallSavings: SMALL_SAVINGS_RATES_Q3_FY2627,
    });
  });

  // Authoritative server-side calculation endpoint (reuses shared/finance)
  app.post("/api/calculate/:type", (req, res) => {
    const typeParsed = calculatorTypeSchema.safeParse(req.params.type);
    if (!typeParsed.success) {
      res.status(400).json({ message: "Unsupported calculator type" });
      return;
    }

    try {
      const result = runCalculator(typeParsed.data, req.body ?? {});
      res.json({ type: typeParsed.data, result });
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: formatZodError(error), issues: error.issues });
        return;
      }
      throw error;
    }
  });

  // Authentication endpoints
  app.post(
    "/api/auth/register",
    authLimiter,
    asyncHandler(async (req, res) => {
      const parsed = authCredentialsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ message: formatZodError(parsed.error) });
        return;
      }

      const existing = await storage.getUserByUsername(parsed.data.username);
      if (existing) {
        res.status(409).json({ message: "Username is already taken" });
        return;
      }

      const passwordHash = await hashPassword(parsed.data.password);
      const user = await storage.createUser({
        username: parsed.data.username,
        password: passwordHash,
      });

      await new Promise<void>((resolve, reject) => {
        req.session.regenerate((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      req.session.userId = user.id;

      res.status(201).json({ user: toSafeUser(user) });
    }),
  );

  app.post(
    "/api/auth/login",
    authLimiter,
    asyncHandler(async (req, res) => {
      const parsed = authCredentialsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ message: formatZodError(parsed.error) });
        return;
      }

      const user = await storage.getUserByUsername(parsed.data.username);
      if (!user || !(await verifyPassword(parsed.data.password, user.password))) {
        res.status(401).json({ message: "Invalid username or password" });
        return;
      }

      await new Promise<void>((resolve, reject) => {
        req.session.regenerate((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      req.session.userId = user.id;

      res.json({ user: toSafeUser(user) });
    }),
  );

  app.post("/api/auth/logout", (req, res, next) => {
    req.session.destroy((err) => {
      if (err) {
        next(err);
        return;
      }
      res.clearCookie("fincalc.sid");
      res.json({ ok: true });
    });
  });

  app.get(
    "/api/auth/me",
    asyncHandler(async (req, res) => {
      if (!req.session?.userId) {
        res.json({ user: null });
        return;
      }
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        req.session.userId = undefined;
        res.json({ user: null });
        return;
      }
      res.json({ user: toSafeUser(user) });
    }),
  );

  // Saved calculations CRUD (strictly user-scoped)
  app.get(
    "/api/calculations",
    requireAuth,
    asyncHandler(async (req, res) => {
      const items = await storage.listCalculationsByUser(req.session.userId!);
      res.json({ items });
    }),
  );

  app.get(
    "/api/calculations/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const item = await storage.getCalculationById(req.params.id, req.session.userId!);
      if (!item) {
        res.status(404).json({ message: "Saved calculation not found" });
        return;
      }
      res.json({ item });
    }),
  );

  app.post(
    "/api/calculations",
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = savedCalculationInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ message: formatZodError(parsed.error) });
        return;
      }
      const item = await storage.createCalculation(req.session.userId!, parsed.data);
      res.status(201).json({ item });
    }),
  );

  app.patch(
    "/api/calculations/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = updateSavedCalculationSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ message: formatZodError(parsed.error) });
        return;
      }
      const updated = await storage.updateCalculation(
        req.params.id,
        req.session.userId!,
        parsed.data,
      );
      if (!updated) {
        res.status(404).json({ message: "Saved calculation not found" });
        return;
      }
      res.json({ item: updated });
    }),
  );

  app.delete(
    "/api/calculations/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const deleted = await storage.deleteCalculation(req.params.id, req.session.userId!);
      if (!deleted) {
        res.status(404).json({ message: "Saved calculation not found" });
        return;
      }
      res.json({ ok: true });
    }),
  );

  app.post(
    "/api/calculations/bulk-import",
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = bulkImportCalculationsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ message: formatZodError(parsed.error) });
        return;
      }
      const items = await storage.bulkCreateCalculations(req.session.userId!, parsed.data.items);
      res.status(201).json({ items });
    }),
  );
}
