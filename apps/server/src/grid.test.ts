import { describe, expect, it } from "vitest";
import { isSeatInGrid, seatPositionSchema } from "@mosaik/shared";

describe("isSeatInGrid", () => {
  it("accepte les places de la grille, bords compris", () => {
    expect(isSeatInGrid({ row: 0, col: 0 }, 5, 8)).toBe(true);
    expect(isSeatInGrid({ row: 4, col: 7 }, 5, 8)).toBe(true);
  });

  it("refuse les places hors de la grille", () => {
    expect(isSeatInGrid({ row: 5, col: 0 }, 5, 8)).toBe(false);
    expect(isSeatInGrid({ row: 0, col: 8 }, 5, 8)).toBe(false);
    expect(isSeatInGrid({ row: -1, col: 0 }, 5, 8)).toBe(false);
  });
});

describe("seatPositionSchema", () => {
  it("refuse les valeurs non entières, négatives ou textuelles", () => {
    expect(seatPositionSchema.safeParse({ row: 1.5, col: 0 }).success).toBe(
      false,
    );
    expect(seatPositionSchema.safeParse({ row: -1, col: 0 }).success).toBe(
      false,
    );
    expect(seatPositionSchema.safeParse({ row: "1", col: 0 }).success).toBe(
      false,
    );
  });
});
