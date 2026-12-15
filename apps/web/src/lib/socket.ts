import { io, type Socket } from "socket.io-client";
import {
  AUDIENCE_NAMESPACE,
  CONTROL_NAMESPACE,
  type AudienceClientToServerEvents,
  type AudienceServerToClientEvents,
  type ControlClientToServerEvents,
  type ControlServerToClientEvents,
} from "@mosaik/shared";
import { apiBase } from "./api";

// Côté client, l'ordre des types est inversé : d'abord ce que le serveur envoie.
export type AudienceSocket = Socket<
  AudienceServerToClientEvents,
  AudienceClientToServerEvents
>;

export type ControlSocket = Socket<
  ControlServerToClientEvents,
  ControlClientToServerEvents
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

export function createControlSocket(
  slug: string,
  adminToken: string,
): ControlSocket {
  return io(`${apiBase()}${CONTROL_NAMESPACE}`, {
    auth: { slug, adminToken },
    transports: ["websocket"],
    reconnectionDelayMax: 5000,
  });
}
