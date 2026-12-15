import type { ClockEstimate } from "@mosaik/shared";
import type { ServerClock } from "./server-clock";
import type { AudienceSocket } from "./socket";

export interface ClockSyncHandle {
  stop: () => void;
  /** Lance une salve de mesures (ignorée si une salve est déjà en cours). */
  burst: (count: number, gapMs: number) => Promise<void>;
}

interface PingResult {
  t0: number;
  t1: number;
  serverTime: number;
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function pingOnce(socket: AudienceSocket): Promise<PingResult | null> {
  return new Promise((resolve) => {
    if (!socket.connected) {
      resolve(null);
      return;
    }
    const t0 = performance.now();
    socket.timeout(2000).emit("clock:ping", (error, result) => {
      const t1 = performance.now();
      resolve(error ? null : { t0, t1, serverTime: result.serverTime });
    });
  });
}

/**
 * Mesure l'horloge en continu : une salve de 12 pings à la connexion, puis 3 pings
 * toutes les 10 s, et une salve quand la page redevient visible (un onglet en
 * arrière-plan ou un écran verrouillé fausse les minuteurs).
 */
export function startClockSync(
  socket: AudienceSocket,
  clock: ServerClock,
  onUpdate: (estimate: ClockEstimate | null) => void,
): ClockSyncHandle {
  let stopped = false;
  let running = false;

  async function burst(count: number, gapMs: number): Promise<void> {
    if (running) return;
    running = true;
    try {
      for (let i = 0; i < count && !stopped; i++) {
        const ping = await pingOnce(socket);
        if (ping) {
          clock.addPing(ping.t0, ping.serverTime, ping.t1);
          onUpdate(clock.estimate);
        }
        if (i < count - 1) await sleep(gapMs);
      }
    } finally {
      running = false;
    }
  }

  void burst(12, 120);
  const interval = setInterval(() => void burst(3, 200), 10_000);

  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") void burst(6, 150);
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  return {
    stop: () => {
      stopped = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    },
    burst,
  };
}
