import type { SeatPosition } from "@mosaik/shared";
import { prisma } from "../db";
import { KeyedLock } from "../lib/keyed-lock";
import { isUniqueViolation } from "../lib/prisma-errors";

// Toutes les écritures de places d'un même événement passent l'une après l'autre
// (un seul processus Node). La contrainte UNIQUE en base reste le filet de sécurité.
const seatLock = new KeyedLock();

export type ClaimResult = { ok: true } | { ok: false; error: "SEAT_TAKEN" };

export function listTakenSeats(eventId: string): Promise<SeatPosition[]> {
  return prisma.seat.findMany({
    where: { eventId },
    select: { row: true, col: true },
    orderBy: [{ row: "asc" }, { col: "asc" }],
  });
}

export function getSeatOfClient(
  eventId: string,
  clientId: string,
): Promise<SeatPosition | null> {
  return prisma.seat.findUnique({
    where: { eventId_clientId: { eventId, clientId } },
    select: { row: true, col: true },
  });
}

/** Réserve une place. Si le client en avait déjà une, elle est libérée atomiquement. */
export function claimSeat(params: {
  eventId: string;
  clientId: string;
  row: number;
  col: number;
}): Promise<ClaimResult> {
  const { eventId, clientId, row, col } = params;

  return seatLock.run(eventId, async (): Promise<ClaimResult> => {
    const existing = await prisma.seat.findUnique({
      where: { eventId_clientId: { eventId, clientId } },
    });
    if (existing && existing.row === row && existing.col === col)
      return { ok: true };

    try {
      await prisma.$transaction(async (tx) => {
        if (existing) await tx.seat.delete({ where: { id: existing.id } });
        await tx.seat.create({ data: { eventId, clientId, row, col } });
      });
      return { ok: true };
    } catch (error) {
      // La transaction est annulée : l'ancienne place est conservée.
      if (isUniqueViolation(error)) return { ok: false, error: "SEAT_TAKEN" };
      throw error;
    }
  });
}

/** Libère la place du client. Renvoie true si elle existait. */
export function releaseSeat(
  eventId: string,
  clientId: string,
): Promise<boolean> {
  return seatLock.run(eventId, async () => {
    const existing = await prisma.seat.findUnique({
      where: { eventId_clientId: { eventId, clientId } },
      select: { id: true },
    });
    if (!existing) return false;
    await prisma.seat.deleteMany({ where: { id: existing.id } });
    return true;
  });
}
