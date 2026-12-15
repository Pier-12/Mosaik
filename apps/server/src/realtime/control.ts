import {
  DEFAULT_CUE_LEAD_MS,
  controlAuthSchema,
  scheduleCueSchema,
} from "@mosaik/shared";
import { createWindowLimiter } from "../lib/rate-limit";
import { serverNow } from "../lib/server-clock";
import { verifyAdminToken } from "../security/tokens";
import { listRelevantCues, scheduleCue } from "../services/cue.service";
import {
  findActiveEventBySlug,
  findOpenEventById,
  toPublicEvent,
} from "../services/event.service";
import { audienceRoom, controlRoom } from "./rooms";
import type {
  AudienceNamespace,
  ControlNamespace,
  ControlServerSocket,
} from "./types";

const SCHEDULE_LIMIT = { max: 20, windowMs: 10_000 };

export function setupControl(
  control: ControlNamespace,
  audience: AudienceNamespace,
): void {
  async function sendSessionState(socket: ControlServerSocket): Promise<void> {
    const { eventId } = socket.data;
    const [event, cues] = await Promise.all([
      findOpenEventById(eventId),
      listRelevantCues(eventId),
    ]);
    if (!event) {
      socket.disconnect(true);
      return;
    }
    socket.emit("session:state", {
      event: toPublicEvent(event),
      cues,
      serverTime: serverNow(),
    });
  }

  // Seul le détenteur du jeton de régie peut se connecter (vérification côté serveur).
  control.use(async (socket, next) => {
    try {
      const auth = controlAuthSchema.safeParse(socket.handshake.auth);
      if (!auth.success) {
        next(new Error("INVALID_AUTH"));
        return;
      }
      const event = await findActiveEventBySlug(auth.data.slug);
      if (!event) {
        next(new Error("EVENT_NOT_FOUND"));
        return;
      }
      if (!verifyAdminToken(auth.data.adminToken, event.adminTokenHash)) {
        next(new Error("UNAUTHORIZED"));
        return;
      }
      if (event.status !== "LIVE") {
        next(new Error("EVENT_ENDED"));
        return;
      }
      socket.data.eventId = event.id;
      socket.data.slug = event.slug;
      next();
    } catch (error) {
      console.error("Authentification régie :", error);
      next(new Error("INTERNAL_ERROR"));
    }
  });

  control.on("connection", (socket) => {
    const { eventId } = socket.data;
    const allowSchedule = createWindowLimiter(
      SCHEDULE_LIMIT.max,
      SCHEDULE_LIMIT.windowMs,
    );

    void socket.join(controlRoom(eventId));

    socket.on("cue:schedule", async (raw, ack) => {
      if (typeof ack !== "function") return;
      if (!allowSchedule()) {
        ack({ ok: false, error: "RATE_LIMITED" });
        return;
      }
      try {
        const input = scheduleCueSchema.safeParse(raw);
        if (!input.success) {
          ack({ ok: false, error: "INVALID_INPUT" });
          return;
        }
        const event = await findOpenEventById(eventId);
        if (!event) {
          ack({ ok: false, error: "EVENT_ENDED" });
          return;
        }

        const result = await scheduleCue(
          eventId,
          input.data.cue,
          input.data.leadMs ?? DEFAULT_CUE_LEAD_MS,
        );
        if (!result.ok) {
          ack({ ok: false, error: result.error });
          return;
        }

        // Diffusion à tous les spectateurs et à toutes les régies ouvertes.
        audience.to(audienceRoom(eventId)).emit("cue:play", result.cue);
        control.to(controlRoom(eventId)).emit("cue:play", result.cue);
        ack({ ok: true, cue: result.cue });
      } catch (error) {
        console.error("cue:schedule", error);
        ack({ ok: false, error: "INTERNAL_ERROR" });
      }
    });

    sendSessionState(socket).catch((error: unknown) => {
      console.error("session:state (régie)", error);
    });
  });
}
