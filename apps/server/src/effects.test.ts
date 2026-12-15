import { describe, expect, it } from "vitest";
import {
  IDLE_COLOR,
  MAX_TRANSITIONS_PER_SECOND,
  isCueSpacingSafe,
  luminanceTransitions,
  maxTransitionsPerSecond,
  parseHexColor,
  pickActiveCue,
  relativeLuminance,
  renderCue,
  scheduleCueSchema,
  type Cue,
  type EffectContext,
  type TimelinePoint,
} from "@mosaik/shared";

const context: EffectContext = { row: 0, col: 0, rows: 1, cols: 1, t: 0 };

/** Des consignes blanc / noir qui se succèdent à intervalle régulier. */
function alternatingCues(spacingMs: number, count = 15): Cue[] {
  const cues: Cue[] = [];
  for (let i = 0; i < count; i++) {
    cues.push({
      id: `c${i}`,
      type: "SOLID",
      params: { color: i % 2 === 0 ? "#ffffff" : "#000000" },
      startAt: 1000 + i * spacingMs,
    });
  }
  return cues;
}

/** Couleur d'un écran, milliseconde par milliseconde. */
function sampleTimeline(cues: Cue[], untilMs: number): TimelinePoint[] {
  const timeline: TimelinePoint[] = [];
  for (let t = 0; t <= untilMs; t++) {
    const cue = pickActiveCue(cues, t);
    const rgb = cue
      ? renderCue(cue, { ...context, t: t - cue.startAt })
      : IDLE_COLOR;
    timeline.push({ t, rgb });
  }
  return timeline;
}

describe("parseHexColor", () => {
  it("lit les couleurs #RRGGBB et refuse le reste", () => {
    expect(parseHexColor("#ff8000")).toEqual([255, 128, 0]);
    expect(parseHexColor("#FF8000")).toEqual([255, 128, 0]);
    expect(parseHexColor("ff8000")).toBeNull();
    expect(parseHexColor("#ff80")).toBeNull();
    expect(parseHexColor("#GG0000")).toBeNull();
  });
});

describe("renderCue", () => {
  it("renvoie la couleur d'une consigne unie", () => {
    const cue: Cue = {
      id: "a",
      type: "SOLID",
      params: { color: "#102030" },
      startAt: 0,
    };
    expect(renderCue(cue, context)).toEqual([16, 32, 48]);
  });

  it("renvoie du noir pour un arrêt", () => {
    const cue: Cue = { id: "a", type: "BLACKOUT", params: {}, startAt: 0 };
    expect(renderCue(cue, context)).toEqual([0, 0, 0]);
  });
});

describe("scheduleCueSchema", () => {
  it("accepte une couleur unie valide, avec ou sans délai", () => {
    const cue = { type: "SOLID", params: { color: "#ff0000" } };
    expect(scheduleCueSchema.safeParse({ cue }).success).toBe(true);
    expect(scheduleCueSchema.safeParse({ cue, leadMs: 2000 }).success).toBe(
      true,
    );
  });

  it("refuse une couleur invalide, un type inconnu et un délai hors limites", () => {
    const good = { type: "SOLID", params: { color: "#ff0000" } };
    expect(
      scheduleCueSchema.safeParse({
        cue: { type: "SOLID", params: { color: "red" } },
      }).success,
    ).toBe(false);
    expect(
      scheduleCueSchema.safeParse({ cue: { type: "NOPE", params: {} } })
        .success,
    ).toBe(false);
    expect(
      scheduleCueSchema.safeParse({ cue: good, leadMs: 100 }).success,
    ).toBe(false);
    expect(
      scheduleCueSchema.safeParse({ cue: good, leadMs: 20_000 }).success,
    ).toBe(false);
    expect(
      scheduleCueSchema.safeParse({ cue: good, leadMs: 1500.5 }).success,
    ).toBe(false);
  });
});

describe("sécurité photosensible", () => {
  it("calcule la luminance du blanc et du noir", () => {
    expect(relativeLuminance([255, 255, 255])).toBeCloseTo(1, 5);
    expect(relativeLuminance([0, 0, 0])).toBe(0);
  });

  it("n'accepte que des consignes assez espacées", () => {
    expect(isCueSpacingSafe(null, 0)).toBe(true);
    expect(isCueSpacingSafe(1000, 1333)).toBe(false);
    expect(isCueSpacingSafe(1000, 1334)).toBe(true);
    expect(isCueSpacingSafe(1000, 900)).toBe(false);
  });

  it("limite à 3 transitions par seconde avec l'espacement minimal", () => {
    const timeline = sampleTimeline(alternatingCues(334), 7000);
    const maxPerSecond = maxTransitionsPerSecond(
      luminanceTransitions(timeline),
    );
    expect(maxPerSecond).toBe(MAX_TRANSITIONS_PER_SECOND);
  });

  it("dépasse la limite dès que l'espacement est de 333 ms (le seuil est exact)", () => {
    const timeline = sampleTimeline(alternatingCues(333), 7000);
    const maxPerSecond = maxTransitionsPerSecond(
      luminanceTransitions(timeline),
    );
    expect(maxPerSecond).toBeGreaterThan(MAX_TRANSITIONS_PER_SECOND);
  });
});
