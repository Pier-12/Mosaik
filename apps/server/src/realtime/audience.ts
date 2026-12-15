import type { Server } from "socket.io";
import {
  AUDIENCE_NAMESPACE,
  audienceAuthSchema,
  isSeatInGrid,
  seatPositionSchema,
} from "@mosaik/shared";
import { env } from "../env";
import { serverNow } from "../lib/server-clock";
import {
  findActiveEventBySlug,
  findOpenEventById,
  toPublicEvent,
} from "../services/event.service";
import {
  claimSeat,
  getSeatOfClient,
  listTakenSeats,
  releaseSeat,
} from "../services/seat.service";
import { PresenceTracker } from "./presence";
import type { AudienceNamespace, AudienceServerSocket } from "./types";

const SEATS_BROADCAST_DELAY_MS = 250;
const CLAIM_LIMIT = { max: 20, windowMs: 10_000 };
const PING_LIMIT = { max: 40, windowMs: 10_000 };

const roomOf = (eventId: string) => `event:${eventId}`;
const presenceKey = (eventId: string, clientId: string) =>
  `${eventId}:${clientId}`;

/** Limiteur simple par fenêtre fixe : max appels par windowMs. */
function createWindowLimiter(max: number, windowMs: number) {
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

export function setupAudience(io: Server): void {
  // io.of() renvoie un Namespace sans types précis. La conversion est sûre ici :
  // les événements de ce namespace sont entièrement décrits dans @mosaik/shared
  // et les gestionnaires ci-dessous sont, eux, vérifiés par TypeScript.
  const audience = io.of(AUDIENCE_NAMESPACE) as unknown as AudienceNamespace;
  const presence = new PresenceTracker(env.SEAT_GRACE_SECONDS * 1000);
  const pendingBroadcasts = new Map<string, ReturnType<typeof setTimeout>>();

  /**
   * Diffuse la liste complète des places prises, au plus toutes les 250 ms par événement.
   * Envoyer l'état complet (et pas des différences) évite qu'un message manqué
   * laisse une grille fausse.
   */
  function scheduleSeatsBroadcast(eventId: string): void {
    if (pendingBroadcasts.has(eventId)) return;
    pendingBroadcasts.set(
      eventId,
      setTimeout(async () => {
        pendingBroadcasts.delete(eventId);
        try {
          const taken = await listTakenSeats(eventId);
          audience.to(roomOf(eventId)).emit("seats:update", taken);
        } catch (error) {
          console.error("Diffusion des places impossible :", error);
        }
      }, SEATS_BROADCAST_DELAY_MS),
    );
  }

  async function sendSessionState(socket: AudienceServerSocket): Promise<void> {
    const { eventId, clientId } = socket.data;
    const event = await findOpenEventById(eventId);
    if (!event) {
      socket.disconnect(true);
      return;
    }
    const [mySeat, takenSeats] = await Promise.all([
      getSeatOfClient(eventId, clientId),
      listTakenSeats(eventId),
    ]);
    socket.emit("session:state", {
      event: toPublicEvent(event),
      mySeat,
      takenSeats,
      serverTime: serverNow(),
    });
  }

  // Authentification à la connexion : refuse tout ce qui n'est pas un événement en cours.
  audience.use(async (socket, next) => {
    try {
      const auth = audienceAuthSchema.safeParse(socket.handshake.auth);
      if (!auth.success) {
        next(new Error("INVALID_AUTH"));
        return;
      }
      const event = await findActiveEventBySlug(auth.data.slug);
      if (!event) {
        next(new Error("EVENT_NOT_FOUND"));
        return;
      }
      if (event.status !== "LIVE") {
        next(new Error("EVENT_ENDED"));
        return;
      }
      socket.data.eventId = event.id;
      socket.data.slug = event.slug;
      socket.data.clientId = auth.data.clientId;
      next();
    } catch (error) {
      console.error("Authentification socket :", error);
      next(new Error("INTERNAL_ERROR"));
    }
  });

  audience.on("connection", (socket) => {
    const { eventId, clientId } = socket.data;
    const key = presenceKey(eventId, clientId);
    const allowClaim = createWindowLimiter(
      CLAIM_LIMIT.max,
      CLAIM_LIMIT.windowMs,
    );
    const allowPing = createWindowLimiter(PING_LIMIT.max, PING_LIMIT.windowMs);

    // Les écouteurs sont posés tout de suite (de façon synchrone) : un message
    // reçu pendant les lectures en base ne doit pas être perdu.
    presence.connect(key);
    void socket.join(roomOf(eventId));

    // Horloge : réponse synchrone, la plus rapide possible (aucun accès à la base).
    socket.on("clock:ping", (ack) => {
      if (typeof ack !== "function") return;
      if (!allowPing()) return; // abus : pas de réponse, le client verra un délai dépassé
      ack({ serverTime: serverNow() });
    });

    socket.on("seat:claim", async (raw, ack) => {
      if (typeof ack !== "function") return;
      if (!allowClaim()) {
        ack({ ok: false, error: "RATE_LIMITED" });
        return;
      }
      try {
        const position = seatPositionSchema.safeParse(raw);
        if (!position.success) {
          ack({ ok: false, error: "INVALID_INPUT" });
          return;
        }
        const event = await findOpenEventById(eventId);
        if (!event) {
          ack({ ok: false, error: "EVENT_ENDED" });
          return;
        }
        if (!isSeatInGrid(position.data, event.rows, event.cols)) {
          ack({ ok: false, error: "OUT_OF_RANGE" });
          return;
        }
        const result = await claimSeat({ eventId, clientId, ...position.data });
        if (!result.ok) {
          ack({ ok: false, error: result.error });
          return;
        }
        ack({ ok: true, seat: position.data });
        scheduleSeatsBroadcast(eventId);
      } catch (error) {
        console.error("seat:claim", error);
        ack({ ok: false, error: "INTERNAL_ERROR" });
      }
    });

    socket.on("seat:release", async (ack) => {
      if (typeof ack !== "function") return;
      try {
        if (await releaseSeat(eventId, clientId))
          scheduleSeatsBroadcast(eventId);
        ack({ ok: true });
      } catch (error) {
        console.error("seat:release", error);
        ack({ ok: false });
      }
    });

    socket.on("disconnect", () => {
      presence.disconnect(key, () => {
        releaseSeat(eventId, clientId)
          .then((released) => {
            if (released) scheduleSeatsBroadcast(eventId);
          })
          .catch((error: unknown) =>
            console.error("Libération différée :", error),
          );
      });
    });

    sendSessionState(socket).catch((error: unknown) => {
      console.error("session:state", error);
    });
  });
}
