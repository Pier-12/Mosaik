import { z } from "zod";
import { isHexColor } from "./color";
import { GRID_LIMITS, MAX_CUE_LEAD_MS, MIN_CUE_LEAD_MS } from "./limits";

const gridSize = z
  .number("Un nombre est attendu")
  .int("Un nombre entier est attendu")
  .min(GRID_LIMITS.min, `Minimum ${GRID_LIMITS.min}`)
  .max(GRID_LIMITS.max, `Maximum ${GRID_LIMITS.max}`);

export const createEventSchema = z.object({
  name: z
    .string("Le nom est obligatoire")
    .trim()
    .min(1, "Le nom est obligatoire")
    .max(80, "80 caractères maximum"),
  rows: gridSize,
  cols: gridSize,
});

export type CreateEventInput = z.infer<typeof createEventSchema>;

/** Paramètres envoyés par un spectateur à la connexion Socket.IO. */
export const audienceAuthSchema = z.object({
  slug: z.string().min(1).max(32),
  clientId: z.string().uuid(),
});

/** Paramètres envoyés par la régie à la connexion Socket.IO. */
export const controlAuthSchema = z.object({
  slug: z.string().min(1).max(32),
  adminToken: z.string().min(20).max(200),
});

/** Position d'une place (indices à partir de 0). */
const seatIndex = z
  .number()
  .int()
  .min(0)
  .max(GRID_LIMITS.max - 1);

export const seatPositionSchema = z.object({
  row: seatIndex,
  col: seatIndex,
});

// ---- Consignes ----------------------------------------------------------

const hexColor = z
  .string()
  .refine(isHexColor, "Couleur invalide (format #RRGGBB)");

export const solidParamsSchema = z.object({ color: hexColor });
export type SolidParams = z.infer<typeof solidParamsSchema>;

/** Ce que la régie demande : un type d'effet et ses paramètres. */
export const cueDefinitionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("SOLID"), params: solidParamsSchema }),
  z.object({ type: z.literal("BLACKOUT"), params: z.object({}) }),
]);
export type CueDefinition = z.infer<typeof cueDefinitionSchema>;
export type CueType = CueDefinition["type"];

export const scheduleCueSchema = z.object({
  cue: cueDefinitionSchema,
  leadMs: z.number().int().min(MIN_CUE_LEAD_MS).max(MAX_CUE_LEAD_MS).optional(),
});
export type ScheduleCueInput = z.infer<typeof scheduleCueSchema>;
