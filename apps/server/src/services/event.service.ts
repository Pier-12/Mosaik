import {
  isValidSlug,
  normalizeSlug,
  type CreateEventInput,
  type PublicEvent,
} from "@mosaik/shared";
import { prisma } from "../db";
import { env } from "../env";
import { isUniqueViolation } from "../lib/prisma-errors";
import {
  generateAdminToken,
  generateSlug,
  hashAdminToken,
} from "../security/tokens";

const MAX_SLUG_ATTEMPTS = 5;

export async function createEvent(input: CreateEventInput) {
  const adminToken = generateAdminToken();
  const adminTokenHash = hashAdminToken(adminToken);
  const expiresAt = new Date(Date.now() + env.EVENT_TTL_HOURS * 60 * 60 * 1000);

  // Collision de code : quasi impossible (32^8 combinaisons), mais on la gère.
  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
    try {
      const event = await prisma.event.create({
        data: {
          slug: generateSlug(),
          name: input.name,
          rows: input.rows,
          cols: input.cols,
          adminTokenHash,
          expiresAt,
        },
      });
      return { event, adminToken };
    } catch (error) {
      if (isUniqueViolation(error)) continue;
      throw error;
    }
  }

  throw new Error("Impossible de générer un code d'événement unique");
}

/** Renvoie l'événement s'il existe et n'a pas expiré, sinon null. */
export async function findActiveEventBySlug(rawSlug: string) {
  const slug = normalizeSlug(rawSlug);
  if (!isValidSlug(slug)) return null; // inutile d'interroger la base

  const event = await prisma.event.findUnique({ where: { slug } });
  if (!event || event.expiresAt.getTime() <= Date.now()) return null;
  return event;
}

/** Renvoie l'événement s'il est en cours (ni terminé ni expiré), sinon null. */
export async function findOpenEventById(id: string) {
  const event = await prisma.event.findUnique({ where: { id } });
  if (
    !event ||
    event.status !== "LIVE" ||
    event.expiresAt.getTime() <= Date.now()
  ) {
    return null;
  }
  return event;
}

export function toPublicEvent(event: {
  slug: string;
  name: string;
  rows: number;
  cols: number;
  status: "LIVE" | "ENDED";
  expiresAt: Date;
}): PublicEvent {
  return {
    slug: event.slug,
    name: event.name,
    rows: event.rows,
    cols: event.cols,
    status: event.status,
    expiresAt: event.expiresAt.toISOString(),
  };
}
