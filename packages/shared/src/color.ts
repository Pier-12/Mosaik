/** Couleur RVB, chaque canal de 0 à 255. */
export type Rgb = readonly [number, number, number];

export const BLACK: Rgb = [0, 0, 0];

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: string): boolean {
  return HEX_COLOR.test(value);
}

/** « #RRGGBB » → couleur RVB, ou null si le format est invalide. */
export function parseHexColor(hex: string): Rgb | null {
  if (!HEX_COLOR.test(hex)) return null;
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

export function rgbToCss(rgb: Rgb): string {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}
