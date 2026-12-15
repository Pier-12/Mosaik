// Vérifie les règles du serveur sur les consignes : espacement minimal et diffusion.
// Usage : npm run cue-rules -w @mosaik/server   (le serveur doit tourner)
import { randomUUID } from "node:crypto";
import { io, type Socket } from "socket.io-client";

const API = process.env.API_URL ?? "http://localhost:4000";

interface CreatedEvent {
  slug: string;
  adminToken: string;
}

interface Ack {
  ok: boolean;
  error?: string;
}

async function createEvent(): Promise<CreatedEvent> {
  const response = await fetch(`${API}/api/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Test des consignes", rows: 3, cols: 3 }),
  });
  if (!response.ok)
    throw new Error(`Création impossible : HTTP ${response.status}`);
  return (await response.json()) as CreatedEvent;
}

function connect(
  namespace: string,
  auth: Record<string, string>,
): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = io(`${API}${namespace}`, {
      auth,
      transports: ["websocket"],
      forceNew: true,
    });
    socket.once("session:state", () => resolve(socket));
    socket.once("connect_error", reject);
  });
}

function schedule(socket: Socket, color: string): Promise<Ack> {
  return new Promise((resolve) => {
    socket
      .timeout(5000)
      .emit(
        "cue:schedule",
        { cue: { type: "SOLID", params: { color } }, leadMs: 1000 },
        (error: Error | null, result: Ack) => {
          resolve(error ? { ok: false, error: "TIMEOUT" } : result);
        },
      );
  });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const { slug, adminToken } = await createEvent();
  const control = await connect("/control", { slug, adminToken });
  const audience = await connect("/audience", { slug, clientId: randomUUID() });

  const received: string[] = [];
  audience.on("cue:play", (cue: { id: string }) => received.push(cue.id));

  const first = await schedule(control, "#ff0000");
  const second = await schedule(control, "#0000ff"); // quelques ms après : trop proche
  await wait(400);
  const third = await schedule(control, "#00ff00"); // plus de 334 ms après la première
  await wait(300); // laisse arriver les diffusions

  console.log("1re consigne :", first);
  console.log("2e consigne  :", second);
  console.log("3e consigne  :", third);
  console.log(`Diffusions reçues par un spectateur : ${received.length}`);

  control.disconnect();
  audience.disconnect();

  const success =
    first.ok &&
    !second.ok &&
    second.error === "TOO_FAST" &&
    third.ok &&
    received.length === 2;

  if (success) {
    console.log("OK : la consigne trop proche est refusée et jamais diffusée.");
    process.exit(0);
  }
  console.error("ÉCHEC : le résultat n'est pas celui attendu.");
  process.exit(1);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
