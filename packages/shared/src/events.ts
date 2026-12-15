import type { PublicEvent } from "./types";

export const AUDIENCE_NAMESPACE = "/audience";

/** Position d'une place, en indices à partir de 0 (l'interface affiche +1). */
export interface SeatPosition {
  row: number;
  col: number;
}

export type SeatErrorCode =
  | "SEAT_TAKEN"
  | "OUT_OF_RANGE"
  | "EVENT_ENDED"
  | "INVALID_INPUT"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export type SeatAck =
  | { ok: true; seat: SeatPosition }
  | { ok: false; error: SeatErrorCode };

export interface ReleaseAck {
  ok: boolean;
}

/** Réponse au ping d'horloge : l'heure du serveur (ms, horloge du serveur). */
export interface ClockPingAck {
  serverTime: number;
}

/** État complet envoyé à la connexion et à chaque reconnexion. */
export interface AudienceSessionState {
  event: PublicEvent;
  mySeat: SeatPosition | null;
  takenSeats: SeatPosition[];
  serverTime: number;
}

export interface AudienceServerToClientEvents {
  "session:state": (state: AudienceSessionState) => void;
  "seats:update": (takenSeats: SeatPosition[]) => void;
}

export interface AudienceClientToServerEvents {
  "clock:ping": (ack: (result: ClockPingAck) => void) => void;
  "seat:claim": (
    position: SeatPosition,
    ack: (result: SeatAck) => void,
  ) => void;
  "seat:release": (ack: (result: ReleaseAck) => void) => void;
}
