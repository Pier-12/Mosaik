"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Cue, CueDefinition, ScheduleCueError } from "@mosaik/shared";
import { createControlSocket, type ControlSocket } from "@/lib/socket";
import type { ConnectionStatus } from "./useAudienceSession";

export type ScheduleOutcome =
  | { ok: true; cue: Cue }
  | { ok: false; error: ScheduleCueError | "NOT_CONNECTED" | "TIMEOUT" };

// Refus définitifs du serveur : inutile de réessayer.
const FATAL_ERRORS = new Set([
  "INVALID_AUTH",
  "EVENT_NOT_FOUND",
  "UNAUTHORIZED",
  "EVENT_ENDED",
]);

export function useControlSession(slug: string, token: string) {
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [lastCue, setLastCue] = useState<Cue | null>(null);
  const socketRef = useRef<ControlSocket | null>(null);

  useEffect(() => {
    const socket = createControlSocket(slug, token);
    socketRef.current = socket;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    socket.on("connect", () => setStatus("connected"));

    socket.on("disconnect", (reason) => {
      setStatus("reconnecting");
      if (reason === "io server disconnect") socket.connect();
    });

    socket.on("connect_error", (error) => {
      if (FATAL_ERRORS.has(error.message)) {
        setFatalError(error.message);
        return;
      }
      setStatus("reconnecting");
      if (!socket.active) retryTimer = setTimeout(() => socket.connect(), 2000);
    });

    socket.on("session:state", (state) => {
      setLastCue(state.cues[state.cues.length - 1] ?? null);
    });

    socket.on("cue:play", (cue) => setLastCue(cue));

    return () => {
      clearTimeout(retryTimer);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [slug, token]);

  const scheduleCue = useCallback(
    (cue: CueDefinition, leadMs?: number) =>
      new Promise<ScheduleOutcome>((resolve) => {
        const socket = socketRef.current;
        if (!socket?.connected) {
          resolve({ ok: false, error: "NOT_CONNECTED" });
          return;
        }
        socket
          .timeout(5000)
          .emit("cue:schedule", { cue, leadMs }, (error, result) => {
            if (error) {
              resolve({ ok: false, error: "TIMEOUT" });
              return;
            }
            resolve(result);
          });
      }),
    [],
  );

  return { status, fatalError, lastCue, scheduleCue };
}
