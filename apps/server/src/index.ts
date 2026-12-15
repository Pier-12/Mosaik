import { createServer } from "node:http";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { GRID_LIMITS } from "@mosaik/shared";
import { prisma } from "./db";
import { env } from "./env";
import { eventsRouter } from "./http/events.routes";
import { attachRealtime } from "./realtime";

const app = express();

app.use(cors({ origin: env.CORS_ORIGINS }));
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

const httpServer = createServer(app);
const io = attachRealtime(httpServer);

httpServer.listen(env.PORT, () => {
  console.log(`Serveur Mosaik sur http://localhost:${env.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`${signal} reçu, arrêt en cours…`);
  await io.close(); // coupe les connexions et ferme aussi le serveur HTTP
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
