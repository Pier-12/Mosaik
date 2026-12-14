import { createServer } from "node:http";
import cors from "cors";
import express from "express";
import { GRID_LIMITS } from "@mosaik/shared";
import { prisma } from "./db";
import { env } from "./env";

const app = express();

app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json());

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
