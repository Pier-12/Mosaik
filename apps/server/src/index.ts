import { createServer } from "node:http";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { GRID_LIMITS } from "@mosaik/shared";
import { prisma } from "./db";
import { env } from "./env";
import { eventsRouter } from "./http/events.routes";

const app = express();

app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json({ limit: "10kb" }));

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: "ok",
      database: "up",
      gridLimits: GRID_LIMITS,
      time: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Base de données injoignable :", error);
    res.status(503).json({ status: "error", database: "down" });
  }
});

app.use("/api/events", eventsRouter);

// Dernier filet : une erreur inattendue ne doit jamais fuiter de détails au client.
const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: "INTERNAL_ERROR" });
};
app.use(errorHandler);

// Serveur HTTP explicite : Socket.IO s'y accrochera à l'étape 3.
const httpServer = createServer(app);

httpServer.listen(env.PORT, () => {
  console.log(`Serveur Mosaik sur http://localhost:${env.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`${signal} reçu, arrêt en cours…`);
  httpServer.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
