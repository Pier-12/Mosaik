import type { Namespace, Socket } from "socket.io";
import type {
  AudienceClientToServerEvents,
  AudienceServerToClientEvents,
} from "@mosaik/shared";

export interface AudienceSocketData {
  eventId: string;
  slug: string;
  clientId: string;
}

export type NoServerEvents = Record<string, never>;

export type AudienceNamespace = Namespace<
  AudienceClientToServerEvents,
  AudienceServerToClientEvents,
  NoServerEvents,
  AudienceSocketData
>;

export type AudienceServerSocket = Socket<
  AudienceClientToServerEvents,
  AudienceServerToClientEvents,
  NoServerEvents,
  AudienceSocketData
>;
