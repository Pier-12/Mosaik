import { Router } from "express";
import rateLimit from "express-rate-limit";
import { createEventSchema, type CreateEventResponse } from "@mosaik/shared";
import { env } from "../env";
import { verifyAdminToken } from "../security/tokens";
import {
  createEvent,
  findActiveEventBySlug,
  toPublicEvent,
} from "../services/event.service";

export const eventsRouter = Router();

// Limite la création d'événements en masse depuis une même adresse IP.
const createLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "TOO_MANY_REQUESTS" },
});

eventsRouter.post("/", createLimiter, async (req, res) => {
  const parsed = createEventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "INVALID_INPUT",
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  const { event, adminToken } = await createEvent(parsed.data);

  const response: CreateEventResponse = {
    slug: event.slug,
    adminToken,
    joinUrl: `${env.PUBLIC_WEB_URL}/j/${event.slug}`,
    // Le jeton est dans le fragment (#) : le navigateur ne l'envoie jamais au serveur.
    controlUrl: `${env.PUBLIC_WEB_URL}/control/${event.slug}#token=${adminToken}`,
    expiresAt: event.expiresAt.toISOString(),
  };
  res.status(201).json(response);
});

eventsRouter.get("/:slug", async (req, res) => {
  const event = await findActiveEventBySlug(req.params.slug);
  if (!event) {
    res.status(404).json({ error: "EVENT_NOT_FOUND" });
    return;
  }
  res.json(toPublicEvent(event));
});

// Vérifie le jeton de régie (en-tête « Authorization: Bearer <jeton> »).
eventsRouter.get("/:slug/access", async (req, res) => {
  const event = await findActiveEventBySlug(req.params.slug);
  if (!event) {
    res.status(404).json({ error: "EVENT_NOT_FOUND" });
    return;
  }

  const header = req.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";

  if (!token || !verifyAdminToken(token, event.adminTokenHash)) {
    res.status(401).json({ error: "UNAUTHORIZED" });
    return;
  }
  res.json({ ok: true });
});
