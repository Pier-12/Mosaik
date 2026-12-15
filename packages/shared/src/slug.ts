/**
 * Alphabet du code public : sans 0, 1, I, O, pour éviter les confusions
 * quand quelqu'un doit recopier le code à la main (QR code illisible).
 */
export const SLUG_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** Met un code saisi par l'utilisateur sous sa forme canonique. */
export function normalizeSlug(value: string): string {
  return value.trim().toUpperCase();
}

import { SLUG_LENGTH } from "./limits";

export function isValidSlug(value: string): boolean {
  if (value.length !== SLUG_LENGTH) return false;
  for (const char of value) {
    if (!SLUG_ALPHABET.includes(char)) return false;
  }
  return true;
}
