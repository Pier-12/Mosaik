import { describe, expect, it } from "vitest";
import { isValidSlug } from "@mosaik/shared";
import {
  generateAdminToken,
  generateSlug,
  hashAdminToken,
  verifyAdminToken,
} from "./tokens";

describe("generateSlug", () => {
  it("produit toujours un code valide", () => {
    for (let i = 0; i < 200; i++) {
      expect(isValidSlug(generateSlug())).toBe(true);
    }
  });

  it("produit des codes différents", () => {
    const slugs = new Set(Array.from({ length: 200 }, () => generateSlug()));
    expect(slugs.size).toBe(200);
  });
});

describe("jeton de régie", () => {
  it("est haché en 64 caractères hexadécimaux", () => {
    expect(hashAdminToken(generateAdminToken())).toMatch(/^[0-9a-f]{64}$/);
  });

  it("accepte le bon jeton", () => {
    const token = generateAdminToken();
    expect(verifyAdminToken(token, hashAdminToken(token))).toBe(true);
  });

  it("refuse un autre jeton", () => {
    const hash = hashAdminToken(generateAdminToken());
    expect(verifyAdminToken(generateAdminToken(), hash)).toBe(false);
  });

  it("refuse un hash mal formé sans lever d'erreur", () => {
    expect(verifyAdminToken("abc", "pas-un-hash")).toBe(false);
  });
});
