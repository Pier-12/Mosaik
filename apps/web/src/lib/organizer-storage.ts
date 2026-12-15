// Le jeton de régie est rangé dans le navigateur de l'organisateur, par événement.
// Le stockage peut être indisponible (navigation privée stricte) : on ne plante jamais.

const key = (slug: string) => `mosaik:admin-token:${slug}`;

export function saveAdminToken(slug: string, token: string): void {
  try {
    localStorage.setItem(key(slug), token);
  } catch {
    // stockage indisponible
  }
}

export function loadAdminToken(slug: string): string | null {
  try {
    return localStorage.getItem(key(slug));
  } catch {
    return null;
  }
}

export function clearAdminToken(slug: string): void {
  try {
    localStorage.removeItem(key(slug));
  } catch {
    // stockage indisponible
  }
}
