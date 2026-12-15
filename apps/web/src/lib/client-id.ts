// Identifiant anonyme d'un téléphone pour UN événement : un UUID aléatoire,
// sans lien avec une personne. Il permet de retrouver sa place après une coupure.
// Un identifiant par événement évite de pouvoir suivre un appareil d'un événement à l'autre.

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const memory = new Map<string, string>();

function generateUuid(): string {
  // crypto.randomUUID n'existe qu'en contexte sécurisé (HTTPS ou localhost) :
  // sur un téléphone en HTTP local, on le reconstruit à partir de getRandomValues.
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getClientId(slug: string): string {
  const cached = memory.get(slug);
  if (cached) return cached;

  const storageKey = `mosaik:client-id:${slug}`;
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored && UUID_V4.test(stored)) {
      memory.set(slug, stored);
      return stored;
    }
  } catch {
    // stockage indisponible : l'identifiant ne vivra que le temps de la page
  }

  const created = generateUuid();
  memory.set(slug, created);
  try {
    localStorage.setItem(storageKey, created);
  } catch {
    // stockage indisponible
  }
  return created;
}
