import type { CueDefinition } from "./schemas";

/** Une consigne programmée : sa définition, un identifiant et son départ (heure serveur, ms). */
export type Cue = CueDefinition & { id: string; startAt: number };

/** La consigne en cours à l'instant t : la dernière dont le départ est passé. */
export function pickActiveCue(cues: readonly Cue[], t: number): Cue | null {
  let active: Cue | null = null;
  for (const cue of cues) {
    if (
      cue.startAt <= t &&
      (active === null || cue.startAt >= active.startAt)
    ) {
      active = cue;
    }
  }
  return active;
}

/** Ajoute (ou remplace, à identifiant égal) une consigne, triée par départ. */
export function mergeCue(cues: readonly Cue[], incoming: Cue): Cue[] {
  return [...cues.filter((cue) => cue.id !== incoming.id), incoming].sort(
    (a, b) => a.startAt - b.startAt,
  );
}

/** Garde la consigne en cours et toutes celles à venir. */
export function pruneCues(cues: readonly Cue[], t: number): Cue[] {
  const active = pickActiveCue(cues, t);
  return cues.filter((cue) => cue.startAt > t || cue.id === active?.id);
}
