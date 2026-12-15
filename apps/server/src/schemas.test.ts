import { describe, expect, it } from "vitest";
import { createEventSchema } from "@mosaik/shared";

describe("createEventSchema", () => {
  it("accepte un événement valide et nettoie le nom", () => {
    const result = createEventSchema.safeParse({
      name: "  Soirée BDE  ",
      rows: 10,
      cols: 12,
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.name).toBe("Soirée BDE");
  });

  it("refuse un nom vide", () => {
    expect(
      createEventSchema.safeParse({ name: "   ", rows: 5, cols: 5 }).success,
    ).toBe(false);
  });

  it("refuse une grille hors limites", () => {
    expect(
      createEventSchema.safeParse({ name: "X", rows: 0, cols: 5 }).success,
    ).toBe(false);
    expect(
      createEventSchema.safeParse({ name: "X", rows: 21, cols: 5 }).success,
    ).toBe(false);
  });

  it("refuse un nombre non entier ou une chaîne", () => {
    expect(
      createEventSchema.safeParse({ name: "X", rows: 2.5, cols: 5 }).success,
    ).toBe(false);
    expect(
      createEventSchema.safeParse({ name: "X", rows: "10", cols: 5 }).success,
    ).toBe(false);
  });
});
