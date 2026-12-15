import { z } from "zod";
import { GRID_LIMITS } from "./limits";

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
