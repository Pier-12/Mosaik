"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  normalizeSlug,
  type PublicEvent,
  type SeatPosition,
} from "@mosaik/shared";
import { PixelScreen } from "@/components/PixelScreen";
import { SeatPicker } from "@/components/SeatPicker";
import {
  useAudienceSession,
  type ClaimError,
} from "@/hooks/useAudienceSession";
import { ApiError, fetchEvent } from "@/lib/api";

type JoinState =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "unreachable" }
  | { kind: "ready"; event: PublicEvent };

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-10">
      {children}
    </main>
  );
}

function describeClaimError(error: ClaimError): string {
  switch (error) {
    case "SEAT_TAKEN":
      return "Cette place vient d’être prise. Choisissez-en une autre.";
    case "RATE_LIMITED":
      return "Trop de tentatives. Patientez quelques secondes.";
    case "NOT_CONNECTED":
    case "TIMEOUT":
      return "Connexion instable. Réessayez dans un instant.";
    case "EVENT_ENDED":
      return "L’événement est terminé.";
    default:
      return "Impossible de réserver cette place.";
  }
}

function SeatStage({ slug }: { slug: string }) {
  const session = useAudienceSession(slug);
  const [selected, setSelected] = useState<SeatPosition | null>(null);
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [showMode, setShowMode] = useState(false);

  if (session.fatalError) {
    return (
      <Shell>
        <h1 className="text-2xl font-bold">
          {session.fatalError === "EVENT_ENDED"
            ? "Événement terminé"
            : "Connexion refusée"}
        </h1>
        <p className="text-slate-400">
          {session.fatalError === "EVENT_ENDED"
            ? "Cet événement est terminé."
            : "Cet événement est introuvable ou a expiré."}
        </p>
        <Link href="/" className="text-indigo-400 hover:underline">
          Retour à l’accueil
        </Link>
      </Shell>
    );
  }

  if (!session.event) {
    return (
      <Shell>
        <p className="text-slate-400">Connexion en cours…</p>
      </Shell>
    );
  }

  const { event, mySeat, status } = session;
  const online = status === "connected";
  const showPicker = !mySeat || changing;

  if (showMode && mySeat) {
    return (
      <PixelScreen
        clock={session.clock}
        cues={session.cues}
        seat={mySeat}
        rows={event.rows}
        cols={event.cols}
        onExit={() => setShowMode(false)}
      />
    );
  }

  async function confirm() {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    const outcome = await session.claimSeat(selected);
    setBusy(false);

    if (outcome.ok) {
      setSelected(null);
      setChanging(false);
      return;
    }
    setMessage(describeClaimError(outcome.error));
    if (outcome.error === "SEAT_TAKEN") setSelected(null);
  }

  async function leave() {
    setBusy(true);
    await session.releaseSeat();
    setBusy(false);
    setChanging(false);
    setSelected(null);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-6 py-8">
      {!online && (
        <p className="rounded-lg bg-amber-950 px-4 py-3 text-sm text-amber-200">
          Connexion perdue, reconnexion en cours… Votre place est conservée
          quelques minutes.
        </p>
      )}

      <header className="space-y-1">
        <h1 className="text-2xl font-bold">{event.name}</h1>
        <p className="text-sm text-slate-400">
          {event.rows} rangs × {event.cols} sièges
        </p>
      </header>

      {mySeat && !changing && (
        <section className="space-y-4 rounded-2xl border border-emerald-700 bg-emerald-950 p-6 text-center">
          <p className="text-sm uppercase tracking-widest text-emerald-300">
            Votre place
          </p>
          <p className="text-4xl font-bold">
            Rang {mySeat.row + 1} · Siège {mySeat.col + 1}
          </p>
          <button
            type="button"
            onClick={() => setShowMode(true)}
            className="w-full rounded-xl bg-emerald-500 px-5 py-4 text-lg font-semibold text-emerald-950 hover:bg-emerald-400"
          >
            Entrer en mode spectacle
          </button>
          <p className="text-sm text-emerald-200">
            L’écran devient un pixel de l’écran géant. Gardez cette page
            ouverte.
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setChanging(true)}
              disabled={!online || busy}
              className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-medium hover:bg-emerald-900 disabled:opacity-50"
            >
              Changer de place
            </button>
            <button
              type="button"
              onClick={leave}
              disabled={!online || busy}
              className="rounded-lg px-4 py-2 text-sm text-emerald-200 hover:underline disabled:opacity-50"
            >
              Libérer ma place
            </button>
          </div>
        </section>
      )}

      {showPicker && (
        <section className="space-y-4">
          <h2 className="font-semibold">
            {mySeat
              ? "Choisissez une nouvelle place"
              : "Choisissez votre place"}
          </h2>

          <SeatPicker
            rows={event.rows}
            cols={event.cols}
            taken={session.takenSeats}
            mine={mySeat}
            selected={selected}
            disabled={busy}
            onSelect={(position) => {
              setSelected(position);
              setMessage(null);
            }}
          />

          {message && (
            <p className="rounded-lg bg-red-950 px-4 py-3 text-sm text-red-300">
              {message}
            </p>
          )}

          <button
            type="button"
            onClick={confirm}
            disabled={!selected || !online || busy}
            className="w-full rounded-xl bg-indigo-500 px-5 py-4 text-lg font-semibold hover:bg-indigo-400 disabled:opacity-50"
          >
            {selected
              ? `Confirmer rang ${selected.row + 1}, siège ${selected.col + 1}`
              : "Touchez une place libre"}
          </button>

          {changing && (
            <button
              type="button"
              onClick={() => {
                setChanging(false);
                setSelected(null);
                setMessage(null);
              }}
              className="w-full text-sm text-slate-400 hover:text-slate-200"
            >
              Annuler
            </button>
          )}
        </section>
      )}
    </main>
  );
}

export default function JoinPage() {
  const params = useParams<{ slug: string }>();
  const slug = normalizeSlug(params.slug);
  const [state, setState] = useState<JoinState>({ kind: "loading" });
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchEvent(slug)
      .then((event) => {
        if (!cancelled) setState({ kind: "ready", event });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState(
          error instanceof ApiError && error.status === 404
            ? { kind: "not-found" }
            : { kind: "unreachable" },
        );
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (state.kind === "loading") {
    return (
      <Shell>
        <p className="text-slate-400">Chargement…</p>
      </Shell>
    );
  }

  if (state.kind === "not-found") {
    return (
      <Shell>
        <h1 className="text-2xl font-bold">Événement introuvable</h1>
        <p className="text-slate-400">
          Vérifiez le code, ou demandez un nouveau QR code à l’organisateur.
        </p>
        <Link href="/" className="text-indigo-400 hover:underline">
          Retour à l’accueil
        </Link>
      </Shell>
    );
  }

  if (state.kind === "unreachable") {
    return (
      <Shell>
        <h1 className="text-2xl font-bold">Connexion impossible</h1>
        <p className="text-slate-400">
          Vérifiez votre connexion, puis rechargez la page.
        </p>
      </Shell>
    );
  }

  const { event } = state;

  if (event.status === "ENDED") {
    return (
      <Shell>
        <h1 className="text-2xl font-bold">{event.name}</h1>
        <p className="text-slate-400">Cet événement est terminé.</p>
      </Shell>
    );
  }

  // Aucune connexion temps réel n'est ouverte avant que l'avertissement soit accepté.
  if (!accepted) {
    return (
      <Shell>
        <h1 className="text-2xl font-bold">{event.name}</h1>
        <div className="space-y-3 rounded-2xl border border-amber-700 bg-amber-950 p-5 text-amber-100">
          <h2 className="font-semibold">
            Avertissement : lumières et couleurs changeantes
          </h2>
          <p className="text-sm">
            Votre écran va afficher des couleurs et des animations lumineuses.
            Elles peuvent provoquer des crises chez les personnes photosensibles
            ou épileptiques. Si c’est votre cas, ne participez pas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAccepted(true)}
          className="rounded-xl bg-indigo-500 px-5 py-4 text-lg font-semibold hover:bg-indigo-400"
        >
          J’ai compris, continuer
        </button>
        <Link
          href="/"
          className="text-center text-sm text-slate-400 hover:text-slate-200"
        >
          Je ne participe pas
        </Link>
      </Shell>
    );
  }

  return <SeatStage slug={slug} />;
}
