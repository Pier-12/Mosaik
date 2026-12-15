/** Limiteur simple par fenêtre fixe : au plus `max` appels par `windowMs`. */
export function createWindowLimiter(max: number, windowMs: number) {
  let windowStart = Date.now();
  let count = 0;
  return (): boolean => {
    const now = Date.now();
    if (now - windowStart >= windowMs) {
      windowStart = now;
      count = 0;
    }
    count += 1;
    return count <= max;
  };
}
