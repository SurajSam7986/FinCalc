import { createServer } from "http";
import { createApp } from "./app";
import { closeDb } from "./db";
import { storage } from "./storage";
import { log } from "./logger";
import { setupVite, serveStatic } from "./vite";

(async () => {
  const app = createApp({ storage });
  const server = createServer(app);

  if (storage.mode === "memory") {
    log("DATABASE_URL not set — running with in-memory storage fallback", "storage");
  } else {
    log("Connected to PostgreSQL storage via Drizzle ORM", "storage");
  }

  // Register Vite / static catch-all AFTER API routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = parseInt(process.env.PORT || "5000", 10);
  server.listen(
    {
      port,
      host: "0.0.0.0",
    },
    () => {
      log(`serving on port ${port}`);
    },
  );

  const shutdown = async (signal: string) => {
    log(`${signal} received — shutting down gracefully`, "server");
    server.close(async () => {
      try {
        await closeDb();
      } catch (err) {
        log(`Error closing DB pool: ${(err as Error).message}`, "error");
      }
      process.exit(0);
    });
    // Force exit if connections hang
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
})();
