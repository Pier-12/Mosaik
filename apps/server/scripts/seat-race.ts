// 30 faux spectateurs réservent la MÊME place en même temps : une seule doit gagner.
// Usage : npm run seat-race -w @mosaik/server   (le serveur doit tourner)
import { randomUUID } from "node:crypto";
import { io, type Socket } from "socket.io-client";

const API = process.env.API_URL ?? "http://localhost:4000";
const CLIENTS = Number(process.env.CLIENTS ?? 30);

interface ClaimResult {
  ok: boolean;
  error?: string;
}

async function createEvent(): Promise<string> {
  const response = await fetch(`${API}/api/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Test de course", rows: 5, cols: 5 }),
  });
  if (!response.ok)
    throw new Error(`Création impossible : HTTP ${response.status}`);
  const data = (await response.json()) as { slug: string };
  return data.slug;
}

function connectClient(slug: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = io(`${API}/audience`, {
      auth: { slug, clientId: randomUUID() },
      transports: ["websocket"],
      forceNew: true,
    });
    socket.once("session:state", () => resolve(socket));
    socket.once("connect_error", reject);
  });
}

function claim(socket: Socket, row: number, col: number): Promise<ClaimResult> {
  return new Promise((resolve) => {
    socket
      .timeout(5000)
      .emit(
        "seat:claim",
        { row, col },
        (error: Error | null, result: ClaimResult) => {
          resolve(error ? { ok: false, error: "TIMEOUT" } : result);
        },
      );
  });
}

async function main() {
  const slug = await createEvent();
  const sockets = await Promise.all(
    Array.from({ length: CLIENTS }, () => connectClient(slug)),
  );
  console.log(`${sockets.length} clients connectés à l'événement ${slug}`);

  const results = await Promise.all(
    sockets.map((socket) => claim(socket, 2, 2)),
  );
  const winners = results.filter((r) => r.ok).length;
  const refused = results.filter((r) => r.error === "SEAT_TAKEN").length;
  console.log(`${winners} place attribuée, ${refused} refus SEAT_TAKEN`);

  for (const socket of sockets) socket.disconnect();

  if (winners === 1 && refused === CLIENTS - 1) {
    console.log("OK : une seule place attribuée.");
    process.exit(0);
  }
  console.error("ÉCHEC : le résultat n'est pas celui attendu.");
  process.exit(1);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
