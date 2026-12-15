/**
 * Horloge du serveur, en millisecondes avec décimales.
 * Elle est monotone : une correction de l'heure du système (synchronisation
 * Windows, par exemple) ne la fait pas sauter. Toute heure échangée avec les
 * téléphones passe par cette fonction, jamais par Date.now().
 */
export function serverNow(): number {
  return performance.timeOrigin + performance.now();
}
