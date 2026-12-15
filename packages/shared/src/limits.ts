/** Taille minimale et maximale de la grille (rangs et sièges par rang). */
export const GRID_LIMITS = { min: 1, max: 20 } as const;

/** Longueur du code public d'un événement (celui du QR code). */
export const SLUG_LENGTH = 8;

/** Délai entre l'ordre de la régie et le départ d'une consigne (ms). */
export const DEFAULT_CUE_LEAD_MS = 2000;
export const MIN_CUE_LEAD_MS = 500;
export const MAX_CUE_LEAD_MS = 10_000;
