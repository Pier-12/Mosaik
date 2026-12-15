import { describe, expect, it } from "vitest";
import { ClockEstimator, sampleFromPing } from "@mosaik/shared";

// Générateur pseudo-aléatoire à graine fixe : le test est reproductible.
function seededRandom(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("sampleFromPing", () => {
  it("suppose la réponse datée à mi-chemin de l'aller-retour", () => {
    const sample = sampleFromPing(1000, 5020, 1040);
    expect(sample.rttMs).toBe(40);
    expect(sample.offsetMs).toBe(4000);
  });
});

describe("ClockEstimator", () => {
  it("n'a pas d'estimation sans échantillon", () => {
    expect(new ClockEstimator().estimate).toBeNull();
  });

  it("rejette les échantillons invalides ou trop lents", () => {
    const estimator = new ClockEstimator({ maxRttMs: 1000 });
    expect(estimator.add({ offsetMs: Number.NaN, rttMs: 10 })).toBe(false);
    expect(estimator.add({ offsetMs: 0, rttMs: -1 })).toBe(false);
    expect(estimator.add({ offsetMs: 0, rttMs: 1001 })).toBe(false);
    expect(estimator.estimate).toBeNull();
  });

  it("ignore un échantillon lent aberrant", () => {
    const estimator = new ClockEstimator({ keepBest: 5 });
    for (let i = 0; i < 5; i++)
      estimator.add({ offsetMs: 4000 + i, rttMs: 40 + i });
    estimator.add({ offsetMs: 4400, rttMs: 900 });

    const estimate = estimator.estimate!;
    expect(estimate.offsetMs).toBe(4002); // médiane de 4000 à 4004
    expect(estimate.sampleCount).toBe(6);
  });

  it("calcule la gigue, le meilleur RTT et l'incertitude", () => {
    const estimator = new ClockEstimator();
    estimator.add({ offsetMs: 4000, rttMs: 20 });
    estimator.add({ offsetMs: 4010, rttMs: 30 });

    const estimate = estimator.estimate!;
    expect(estimate.offsetMs).toBe(4005);
    expect(estimate.jitterMs).toBe(10);
    expect(estimate.rttMs).toBe(20);
    expect(estimate.uncertaintyMs).toBe(15); // la moitié du plus long RTT retenu
  });

  it("ne garde que les échantillons les plus récents", () => {
    const estimator = new ClockEstimator({ maxSamples: 10 });
    for (let i = 0; i < 25; i++) estimator.add({ offsetMs: i, rttMs: 20 });
    expect(estimator.estimate!.sampleCount).toBe(10);
  });

  it("reste dans la borne théorique sur un réseau asymétrique et bruité", () => {
    const random = seededRandom(42);
    const trueOffset = 12345.678;
    const estimator = new ClockEstimator();
    let clientTime = 100_000;

    for (let i = 0; i < 40; i++) {
      const up = 5 + random() * 80; // aller : 5 à 85 ms
      const down = 5 + random() * 20; // retour : 5 à 25 ms (asymétrique)
      const serverTime = clientTime + trueOffset + up;
      estimator.add(
        sampleFromPing(clientTime, serverTime, clientTime + up + down),
      );
      clientTime += 150;
    }

    const estimate = estimator.estimate!;
    const error = Math.abs(estimate.offsetMs - trueOffset);
    expect(error).toBeLessThanOrEqual(estimate.uncertaintyMs + 1e-6);
  });

  it("oublie tout après clear()", () => {
    const estimator = new ClockEstimator();
    estimator.add({ offsetMs: 1, rttMs: 10 });
    estimator.clear();
    expect(estimator.estimate).toBeNull();
  });
});
