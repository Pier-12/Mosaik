import {
  ClockEstimator,
  sampleFromPing,
  type ClockEstimate,
} from "@mosaik/shared";

/**
 * Horloge du serveur vue depuis le navigateur.
 * Heure serveur = performance.now() + décalage mesuré.
 */
export class ServerClock {
  private readonly estimator = new ClockEstimator();
  private current: ClockEstimate | null = null;

  get estimate(): ClockEstimate | null {
    return this.current;
  }

  get isSynced(): boolean {
    return this.current !== null;
  }

  /**
   * Convertit un instant de l'horloge monotone du navigateur (performance.now(),
   * ou l'horodatage d'une image d'animation) en heure serveur.
   * Avant la première mesure, on suppose l'heure locale : c'est faux, et isSynced le dit.
   */
  fromPerfTime = (perfMs: number): number =>
    perfMs + (this.current?.offsetMs ?? performance.timeOrigin);

  now = (): number => this.fromPerfTime(performance.now());

  addPing(t0: number, serverTime: number, t1: number): void {
    if (this.estimator.add(sampleFromPing(t0, serverTime, t1))) {
      this.current = this.estimator.estimate;
    }
  }

  /**
   * Nouvelle connexion : les anciennes mesures ne sont plus fiables (le serveur
   * a pu redémarrer), mais on garde la dernière estimation jusqu'à la première
   * nouvelle mesure pour ne jamais se retrouver sans horloge.
   */
  beginNewEpoch(): void {
    this.estimator.clear();
  }
}
