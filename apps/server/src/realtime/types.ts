import type { Namespace, Socket } from "socket.io";
import type {
  AudienceClientToServerEvents,
  AudienceServerToClientEvents,
  ControlClientToServerEvents,
  ControlServerToClientEvents,
} from "@mosaik/shared";

export type NoServerEvents = Record<string, never>;

export interface AudienceSocketData {
  eventId: string;
  slug: string;
  clientId: string;
}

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

export interface ControlSocketData {
  eventId: string;
  slug: string;
}

export type ControlNamespace = Namespace<
  ControlClientToServerEvents,
  ControlServerToClientEvents,
  NoServerEvents,
  ControlSocketData
>;

export type ControlServerSocket = Socket<
  ControlClientToServerEvents,
  ControlServerToClientEvents,
  NoServerEvents,
  ControlSocketData
>;
