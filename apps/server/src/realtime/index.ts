import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { env } from "../env";
import { setupAudience } from "./audience";

export function attachRealtime(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: { origin: env.CORS_ORIGINS },
    // WebSocket uniquement, sans repli sur le long-polling : latence plus stable,
    // indispensable pour la synchronisation d'horloge de l'étape 4.
    transports: ["websocket"],
  });

  setupAudience(io);
  return io;
}
