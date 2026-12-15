import { io, type Socket } from "socket.io-client";
import {
  AUDIENCE_NAMESPACE,
  type AudienceClientToServerEvents,
  type AudienceServerToClientEvents,
} from "@mosaik/shared";
import { apiBase } from "./api";

// Côté client, l'ordre des types est inversé : d'abord ce que le serveur envoie.
export type AudienceSocket = Socket<
  AudienceServerToClientEvents,
  AudienceClientToServerEvents
>;

export function createAudienceSocket(
  slug: string,
  clientId: string,
): AudienceSocket {
  return io(`${apiBase()}${AUDIENCE_NAMESPACE}`, {
    auth: { slug, clientId },
    transports: ["websocket"],
    reconnectionDelayMax: 5000,
  });
}
