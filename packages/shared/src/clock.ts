/** Résultat d'un échange ping/pong, dans le repère de l'horloge monotone du client. */
export interface ClockSample {
  /** Heure serveur moins heure monotone du client (ms). */
  offsetMs: number;
  /** Durée de l'aller-retour mesurée par le client (ms). */
  rttMs: number;
}

export interface ClockEstimate {
  /** Heure serveur = performance.now() + offsetMs. */
  offsetMs: number;
  /** Aller-retour du meilleur échantillon. */
  rttMs: number;
  /**
   * Erreur maximale théorique : la moitié du plus long aller-retour parmi les
   * échantillons retenus (cas d'un réseau totalement asymétrique).
   */
  uncertaintyMs: number;
  /** Écart entre les meilleurs échantillons retenus. */
  jitterMs: number;
  sampleCount: number;
}

/**
 * t0 : envoi du ping (horloge monotone du client)
 * serverTime : heure serveur inscrite dans la réponse
 * t1 : réception de la réponse (horloge monotone du client)
 * On suppose la réponse datée à mi-chemin de l'aller-retour.
 */
export function sampleFromPing(
  t0: number,
  serverTime: number,
  t1: number,
): ClockSample {
  return { offsetMs: serverTime - (t0 + t1) / 2, rttMs: t1 - t0 };
}

/** Médiane d'une liste déjà triée par ordre croissant. */
function median(sorted: number[]): number {
  const middle = Math.floor(sorted.length / 2);
  const value = sorted[middle]!;
  if (sorted.length % 2 === 1) return value;
  return (sorted[middle - 1]! + value) / 2;
}

export interface ClockEstimatorOptions {
  /** Nombre d'échantillons récents conservés. */
  maxSamples?: number;
  /** Nombre d'échantillons au plus faible RTT utilisés pour l'estimation. */
  keepBest?: number;
  /** Les échantillons plus lents que cela sont ignorés. */
  maxRttMs?: number;
}

export class ClockEstimator {
  private samples: ClockSample[] = [];
  private readonly maxSamples: number;
  private readonly keepBest: number;
  private readonly maxRttMs: number;

  constructor(options: ClockEstimatorOptions = {}) {
    this.maxSamples = options.maxSamples ?? 32;
    this.keepBest = options.keepBest ?? 5;
    this.maxRttMs = options.maxRttMs ?? 3000;
  }

  /** Renvoie false si l'échantillon est invalide ou trop lent. */
  add(sample: ClockSample): boolean {
    if (!Number.isFinite(sample.offsetMs) || !Number.isFinite(sample.rttMs))
      return false;
    if (sample.rttMs < 0 || sample.rttMs > this.maxRttMs) return false;

    this.samples.push(sample);
    if (this.samples.length > this.maxSamples) this.samples.shift();
    return true;
  }

  clear(): void {
    this.samples = [];
  }

  get estimate(): ClockEstimate | null {
    if (this.samples.length === 0) return null;

    // Les échantillons les plus rapides ont le moins subi de files d'attente :
    // ce sont les plus fiables.
    const best = [...this.samples]
      .sort((a, b) => a.rttMs - b.rttMs)
      .slice(0, this.keepBest);
    const offsets = best.map((sample) => sample.offsetMs).sort((a, b) => a - b);

    return {
      offsetMs: median(offsets),
      rttMs: best[0]!.rttMs,
      uncertaintyMs: best[best.length - 1]!.rttMs / 2,
      jitterMs: offsets[offsets.length - 1]! - offsets[0]!,
      sampleCount: this.samples.length,
    };
  }
}
