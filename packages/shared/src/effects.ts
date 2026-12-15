import { BLACK, parseHexColor, type Rgb } from "./color";
import type { Cue } from "./cues";
import type { SolidParams } from "./schemas";

/** Ce que sait un effet pour calculer la couleur d'UN téléphone à un instant donné. */
export interface EffectContext {
  row: number;
  col: number;
  rows: number;
  cols: number;
  /** Millisecondes écoulées depuis le départ de la consigne. */
  t: number;
}

/** Couleur d'un écran sans consigne en cours. */
export const IDLE_COLOR: Rgb = BLACK;

export function renderSolid(params: SolidParams): Rgb {
  return parseHexColor(params.color) ?? BLACK;
}

/** Fonction pure : mêmes entrées, même couleur, sur tous les téléphones. */
export function renderCue(cue: Cue, _context: EffectContext): Rgb {
  switch (cue.type) {
    case "SOLID":
      return renderSolid(cue.params);
    case "BLACKOUT":
      return BLACK;
  }
}
