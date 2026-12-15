export type EventStatus = "LIVE" | "ENDED";

/** Ce que n'importe qui (spectateur) a le droit de savoir sur un événement. */
export interface PublicEvent {
  slug: string;
  name: string;
  rows: number;
  cols: number;
  status: EventStatus;
  expiresAt: string;
}

/** Réponse à la création : le seul moment où le jeton de régie est visible. */
export interface CreateEventResponse {
  slug: string;
  adminToken: string;
  joinUrl: string;
  controlUrl: string;
  expiresAt: string;
}
