/**
 * Suit les connexions par clé (événement + client) et laisse un délai de grâce
 * avant de considérer qu'un client est parti pour de bon.
 */
export class PresenceTracker {
  private readonly graceMs: number;
  private readonly counts = new Map<string, number>();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(graceMs: number) {
    this.graceMs = graceMs;
  }

  connect(key: string): void {
    this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
    const timer = this.timers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(key);
    }
  }

  /** onExpire est appelée si aucune connexion ne revient avant la fin du délai. */
  disconnect(key: string, onExpire: () => void): void {
    const remaining = (this.counts.get(key) ?? 1) - 1;
    if (remaining > 0) {
      this.counts.set(key, remaining); // un autre onglet du même téléphone reste connecté
      return;
    }
    this.counts.delete(key);
    this.timers.set(
      key,
      setTimeout(() => {
        this.timers.delete(key);
        onExpire();
      }, this.graceMs),
    );
  }

  isConnected(key: string): boolean {
    return (this.counts.get(key) ?? 0) > 0;
  }
}
