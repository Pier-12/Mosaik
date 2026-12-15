import type { SeatPosition } from "./events";

export function isSeatInGrid(
  position: SeatPosition,
  rows: number,
  cols: number,
): boolean {
  return (
    position.row >= 0 &&
    position.row < rows &&
    position.col >= 0 &&
    position.col < cols
  );
}

/** Clé texte d'une place, pratique pour les ensembles (Set). */
export function seatKey(position: SeatPosition): string {
  return `${position.row}:${position.col}`;
}
