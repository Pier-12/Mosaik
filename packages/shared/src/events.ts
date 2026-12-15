import type { Cue } from "./cues";
import type { ScheduleCueInput } from "./schemas";
import type { PublicEvent } from "./types";

export const AUDIENCE_NAMESPACE = "/audience";
export const CONTROL_NAMESPACE = "/control";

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

// ---- Spectateurs ----------------------------------------------------------

/** État complet envoyé à la connexion et à chaque reconnexion. */
export interface AudienceSessionState {
  event: PublicEvent;
  mySeat: SeatPosition | null;
  takenSeats: SeatPosition[];
  /** Consigne en cours (si elle existe) et consignes à venir, triées par départ. */
  cues: Cue[];
  serverTime: number;
}

export interface AudienceServerToClientEvents {
  "session:state": (state: AudienceSessionState) => void;
  "seats:update": (takenSeats: SeatPosition[]) => void;
  "cue:play": (cue: Cue) => void;
}

export interface AudienceClientToServerEvents {
  "clock:ping": (ack: (result: ClockPingAck) => void) => void;
  "seat:claim": (
    position: SeatPosition,
    ack: (result: SeatAck) => void,
  ) => void;
  "seat:release": (ack: (result: ReleaseAck) => void) => void;
}

// ---- Régie ------------------------------------------------------------------

export type ScheduleCueError =
  | "INVALID_INPUT"
  | "TOO_FAST"
  | "EVENT_ENDED"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export type ScheduleCueAck =
  | { ok: true; cue: Cue }
  | { ok: false; error: ScheduleCueError };

export interface ControlSessionState {
  event: PublicEvent;
  cues: Cue[];
  serverTime: number;
}

export interface ControlServerToClientEvents {
  "session:state": (state: ControlSessionState) => void;
  "cue:play": (cue: Cue) => void;
}

export interface ControlClientToServerEvents {
  "cue:schedule": (
    input: ScheduleCueInput,
    ack: (result: ScheduleCueAck) => void,
  ) => void;
}
