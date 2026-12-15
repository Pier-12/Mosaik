import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { SLUG_ALPHABET, SLUG_LENGTH } from "@mosaik/shared";

/** Code public de l'événement (celui du QR code). */
export function generateSlug(): string {
  let slug = "";
  for (let i = 0; i < SLUG_LENGTH; i++) {
    slug += SLUG_ALPHABET.charAt(randomInt(SLUG_ALPHABET.length));
  }
  return slug;
}

/** Jeton secret de la régie : 256 bits aléatoires, affiché une seule fois. */
export function generateAdminToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Seul ce hash (64 caractères hexadécimaux) est stocké en base. */
export function hashAdminToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Comparaison en temps constant, pour ne rien révéler par le temps de réponse. */
export function verifyAdminToken(token: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashAdminToken(token), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
