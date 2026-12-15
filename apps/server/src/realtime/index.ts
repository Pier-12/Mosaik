import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { AUDIENCE_NAMESPACE, CONTROL_NAMESPACE } from "@mosaik/shared";
import { env } from "../env";
import { setupAudience } from "./audience";
import { setupControl } from "./control";
import type { AudienceNamespace, ControlNamespace } from "./types";

export function attachRealtime(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: { origin: env.CORS_ORIGINS },
    // WebSocket uniquement, sans repli sur le long-polling : latence plus stable,
    // indispensable pour la synchronisation d'horloge.
    transports: ["websocket"],
  });

  // io.of() renvoie un Namespace sans types précis. La conversion est sûre ici :
  // les événements de chaque namespace sont entièrement décrits dans @mosaik/shared
  // et les gestionnaires sont, eux, vérifiés par TypeScript.
  const audience = io.of(AUDIENCE_NAMESPACE) as unknown as AudienceNamespace;
  const control = io.of(CONTROL_NAMESPACE) as unknown as ControlNamespace;

  setupAudience(audience);
  setupControl(control, audience);
  return io;
}
