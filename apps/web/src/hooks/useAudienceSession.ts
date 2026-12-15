"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  mergeCue,
  pruneCues,
  type ClockEstimate,
  type Cue,
  type PublicEvent,
  type SeatErrorCode,
  type SeatPosition,
} from "@mosaik/shared";
import { getClientId } from "@/lib/client-id";
import { startClockSync, type ClockSyncHandle } from "@/lib/clock-sync";
import { ServerClock } from "@/lib/server-clock";
import { createAudienceSocket, type AudienceSocket } from "@/lib/socket";

export type ConnectionStatus = "connecting" | "connected" | "reconnecting";
export type ClaimError = SeatErrorCode | "NOT_CONNECTED" | "TIMEOUT";
export type ClaimOutcome =
  | { ok: true; seat: SeatPosition }
  | { ok: false; error: ClaimError };

// Refus définitifs du serveur : inutile de réessayer.
const FATAL_ERRORS = new Set([
  "INVALID_AUTH",
  "EVENT_NOT_FOUND",
  "EVENT_ENDED",
]);

export function useAudienceSession(slug: string) {
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [mySeat, setMySeat] = useState<SeatPosition | null>(null);
  const [takenSeats, setTakenSeats] = useState<SeatPosition[]>([]);
  const [cues, setCues] = useState<Cue[]>([]);
  const [clock] = useState(() => new ServerClock());
  const [clockEstimate, setClockEstimate] = useState<ClockEstimate | null>(
    null,
  );
  const socketRef = useRef<AudienceSocket | null>(null);
  const syncRef = useRef<ClockSyncHandle | null>(null);

  useEffect(() => {
    const socket = createAudienceSocket(slug, getClientId(slug));
    socketRef.current = socket;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    function stopSync() {
      syncRef.current?.stop();
      syncRef.current = null;
    }

    socket.on("connect", () => {
      setStatus("connected");
      // À chaque (re)connexion, on repart sur de nouvelles mesures d'horloge.
      clock.beginNewEpoch();
      stopSync();
      syncRef.current = startClockSync(socket, clock, setClockEstimate);
    });

    socket.on("disconnect", (reason) => {
      stopSync();
      setStatus("reconnecting");
      // Coupure décidée par le serveur : Socket.IO ne réessaie pas seul.
      if (reason === "io server disconnect") socket.connect();
    });

    socket.on("connect_error", (error) => {
      if (FATAL_ERRORS.has(error.message)) {
        setFatalError(error.message);
        return;
      }
      setStatus("reconnecting");
      // Refus temporaire du serveur : Socket.IO ne réessaie pas seul dans ce cas.
      if (!socket.active) retryTimer = setTimeout(() => socket.connect(), 2000);
    });

    // Reçu à la première connexion ET à chaque reconnexion : l'état est toujours resynchronisé.
    socket.on("session:state", (state) => {
      setEvent(state.event);
      setMySeat(state.mySeat);
      setTakenSeats(state.takenSeats);
      setCues(state.cues);
    });

    socket.on("seats:update", (taken) => setTakenSeats(taken));

    socket.on("cue:play", (cue) => {
      // Sans horloge synchronisée, on ne purge rien : on ne sait pas encore quelle heure il est.
      const now = clock.isSynced ? clock.now() : Number.NEGATIVE_INFINITY;
      setCues((previous) => pruneCues(mergeCue(previous, cue), now));
    });

    return () => {
      clearTimeout(retryTimer);
      stopSync();
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [slug, clock]);

  const claimSeat = useCallback(
    (position: SeatPosition) =>
      new Promise<ClaimOutcome>((resolve) => {
        const socket = socketRef.current;
        if (!socket?.connected) {
          resolve({ ok: false, error: "NOT_CONNECTED" });
          return;
        }
        socket.timeout(5000).emit("seat:claim", position, (error, result) => {
          if (error) {
            resolve({ ok: false, error: "TIMEOUT" });
            return;
          }
          if (result.ok) setMySeat(result.seat);
          resolve(result);
        });
      }),
    [],
  );

  const releaseSeat = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        const socket = socketRef.current;
        if (!socket?.connected) {
          resolve(false);
          return;
        }
        socket.timeout(5000).emit("seat:release", (error, result) => {
          if (error || !result.ok) {
            resolve(false);
            return;
          }
          setMySeat(null);
          resolve(true);
        });
      }),
    [],
  );

  /** Efface les mesures et en refait une salve complète (page de test). */
  const resync = useCallback(() => {
    clock.beginNewEpoch();
    void syncRef.current?.burst(12, 120);
  }, [clock]);

  return {
    status,
    fatalError,
    event,
    mySeat,
    takenSeats,
    cues,
    claimSeat,
    releaseSeat,
    clock,
    clockEstimate,
    resync,
  };
}
