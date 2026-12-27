import express, { type Request, type Response, type NextFunction } from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { setupSession } from "./auth";
import { registerRoutes } from "./routes";
import { type IStorage, storage as defaultStorage } from "./storage";
import { log } from "./logger";

export function createApp(options?: { storage?: IStorage }) {
  const app = express();
  const isProd = process.env.NODE_ENV === "production";

  app.disable("x-powered-by");

  app.use(
    helmet({
      contentSecurityPolicy: isProd
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'", "'unsafe-inline'"],
              styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
              fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
              imgSrc: ["'self'", "data:", "blob:"],
              connectSrc: ["'self'"],
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: false,
    }),
  );

  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: false, limit: "100kb" }));

  // General API rate limit
  app.use(
    "/api",
    rateLimit({
      windowMs: 60 * 1000,
      limit: 180,
      standardHeaders: true,
      legacyHeaders: false,
      message: { message: "Too many requests. Please slow down." },
    }),
  );

  setupSession(app);

  // Safe metadata-only API logger (never logs request/response bodies or secrets)
  app.use((req, res, next) => {
    const start = Date.now();
    const path = req.path;

    res.on("finish", () => {
      if (path.startsWith("/api")) {
        const duration = Date.now() - start;
        log(`${req.method} ${path} ${res.statusCode} in ${duration}ms`);
      }
    });

    next();
  });

  registerRoutes(app, options?.storage ?? defaultStorage);

  // API 404 handler
  app.use("/api/*", (_req, res) => {
    res.status(404).json({ message: "API endpoint not found" });
  });

  // Safe global error handler (never re-throws after responding)
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = typeof err?.status === "number" ? err.status : typeof err?.statusCode === "number" ? err.statusCode : 500;
    const isClientError = status >= 400 && status < 500;
    const message =
      isClientError || !isProd
        ? err?.message || "Internal Server Error"
        : "Internal Server Error";

    log(`Error ${status}: ${err?.message || "Unknown error"}`, "error");

    if (!res.headersSent) {
      res.status(status).json({ message });
    }
  });

  return app;
}
