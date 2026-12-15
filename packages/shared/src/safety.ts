import type { Rgb } from "./color";

/**
 * Limite de sécurité photosensible : au plus 3 changements de luminance par seconde.
 * Un « flash » étant une paire de transitions, c'est volontairement plus strict
 * que « 3 flashs par seconde ».
 */
export const MAX_TRANSITIONS_PER_SECOND = 3;

/** Écart minimal entre les départs de deux consignes (334 ms). */
export const MIN_CUE_INTERVAL_MS = Math.ceil(1000 / MAX_TRANSITIONS_PER_SECOND);

export function isCueSpacingSafe(
  previousStartAt: number | null,
  nextStartAt: number,
): boolean {
  return (
    previousStartAt === null ||
    nextStartAt - previousStartAt >= MIN_CUE_INTERVAL_MS
  );
}

/** Luminance relative (WCAG 2.x) : 0 pour le noir, 1 pour le blanc. */
export function relativeLuminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export interface TimelinePoint {
  t: number;
  rgb: Rgb;
}

/** Instants où la luminance change d'au moins `threshold` entre deux points consécutifs. */
export function luminanceTransitions(
  timeline: readonly TimelinePoint[],
  threshold = 0.1,
): number[] {
  const times: number[] = [];
  for (let i = 1; i < timeline.length; i++) {
    const before = relativeLuminance(timeline[i - 1]!.rgb);
    const after = relativeLuminance(timeline[i]!.rgb);
    if (Math.abs(after - before) >= threshold) times.push(timeline[i]!.t);
  }
  return times;
}

/** Plus grand nombre de transitions dans une fenêtre glissante d'une seconde. */
export function maxTransitionsPerSecond(
  transitionTimes: readonly number[],
): number {
  let max = 0;
  let start = 0;
  for (let end = 0; end < transitionTimes.length; end++) {
    while (transitionTimes[end]! - transitionTimes[start]! >= 1000) start++;
    max = Math.max(max, end - start + 1);
  }
  return max;
}
