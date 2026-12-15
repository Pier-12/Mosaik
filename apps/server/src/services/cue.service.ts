import {
  cueDefinitionSchema,
  isCueSpacingSafe,
  type Cue,
  type CueDefinition,
} from "@mosaik/shared";
import { prisma } from "../db";
import { KeyedLock } from "../lib/keyed-lock";
import { serverNow } from "../lib/server-clock";

// Une seule programmation à la fois par événement : l'ordre des consignes est sûr.
const cueLock = new KeyedLock();

export type ScheduleResult =
  | { ok: true; cue: Cue }
  | { ok: false; error: "TOO_FAST" };

/** Relit une consigne en base et la revalide : une ligne illisible est ignorée. */
function toCue(row: {
  id: string;
  type: string;
  params: unknown;
  startAt: Date;
}): Cue | null {
  const parsed = cueDefinitionSchema.safeParse({
    type: row.type,
    params: row.params,
  });
  if (!parsed.success) {
    console.error(`Consigne illisible en base (${row.id}), ignorée.`);
    return null;
  }
  return { ...parsed.data, id: row.id, startAt: row.startAt.getTime() };
}

/**
 * La consigne en cours (dernière dont le départ est passé) et toutes celles à venir.
 * C'est ce qu'un téléphone doit connaître pour reconstituer le spectacle.
 */
export async function listRelevantCues(eventId: string): Promise<Cue[]> {
  const now = new Date(serverNow());
  const [started, upcoming] = await Promise.all([
    prisma.cue.findFirst({
      where: { eventId, startAt: { lte: now } },
      orderBy: { startAt: "desc" },
    }),
    prisma.cue.findMany({
      where: { eventId, startAt: { gt: now } },
      orderBy: { startAt: "asc" },
    }),
  ]);

  const rows = started ? [started, ...upcoming] : upcoming;
  const cues: Cue[] = [];
  for (const row of rows) {
    const cue = toCue(row);
    if (cue) cues.push(cue);
  }
  return cues;
}

/**
 * Programme une consigne : départ = maintenant + délai, arrondi à la milliseconde
 * (la base de données stocke des millisecondes : tout le monde voit le même départ).
 * Refusée si elle serait trop proche de la précédente (sécurité photosensible).
 */
export function scheduleCue(
  eventId: string,
  definition: CueDefinition,
  leadMs: number,
): Promise<ScheduleResult> {
  return cueLock.run(eventId, async (): Promise<ScheduleResult> => {
    const startAt = Math.ceil(serverNow() + leadMs);

    const last = await prisma.cue.findFirst({
      where: { eventId },
      orderBy: { startAt: "desc" },
      select: { startAt: true },
    });
    if (!isCueSpacingSafe(last ? last.startAt.getTime() : null, startAt)) {
      return { ok: false, error: "TOO_FAST" };
    }

    const row = await prisma.cue.create({
      data: {
        eventId,
        type: definition.type,
        params: definition.params,
        startAt: new Date(startAt),
      },
    });

    const cue = toCue(row);
    if (!cue) throw new Error("Consigne illisible juste après sa création");
    return { ok: true, cue };
  });
}
