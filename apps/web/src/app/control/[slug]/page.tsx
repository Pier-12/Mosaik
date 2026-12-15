"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState, type ReactNode } from "react";
import { normalizeSlug, type PublicEvent } from "@mosaik/shared";
import { CopyButton } from "@/components/CopyButton";
import { CuePanel } from "@/components/CuePanel";
import { ApiError, checkAdminAccess, fetchEvent } from "@/lib/api";
import {
  clearAdminToken,
  loadAdminToken,
  saveAdminToken,
} from "@/lib/organizer-storage";

type ControlState =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "unreachable" }
  | { kind: "no-access"; event: PublicEvent }
  | { kind: "ready"; event: PublicEvent; token: string };

function isLocalHost(hostname: string): boolean {
  return (
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]"
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-6 py-10">
      {children}
    </main>
  );
}

export default function ControlPage() {
  const params = useParams<{ slug: string }>();
  const slug = normalizeSlug(params.slug);
  const [state, setState] = useState<ControlState>({ kind: "loading" });
  const [origin, setOrigin] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      // Lien de secours : le jeton arrive dans le fragment (#token=…).
      // On le range puis on l'efface de la barre d'adresse.
      const fromHash = new URLSearchParams(window.location.hash.slice(1)).get(
        "token",
      );
      if (fromHash) {
        saveAdminToken(slug, fromHash);
        window.history.replaceState(null, "", window.location.pathname);
      }

      try {
        const event = await fetchEvent(slug);
        const token = loadAdminToken(slug);

        if (!token) {
          if (!cancelled) setState({ kind: "no-access", event });
          return;
        }

        try {
          await checkAdminAccess(slug, token);
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) {
            clearAdminToken(slug);
            if (!cancelled) setState({ kind: "no-access", event });
            return;
          }
          throw error;
        }

        if (!cancelled) setState({ kind: "ready", event, token });
      } catch (error) {
        if (cancelled) return;
        setState(
          error instanceof ApiError && error.status === 404
            ? { kind: "not-found" }
            : { kind: "unreachable" },
        );
      }
    }

    void load();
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
        <p className="text-slate-400">Il n’existe pas ou il a expiré.</p>
        <Link href="/create" className="text-indigo-400 hover:underline">
          Créer un événement
        </Link>
      </Shell>
    );
  }

  if (state.kind === "unreachable") {
    return (
      <Shell>
        <h1 className="text-2xl font-bold">Serveur injoignable</h1>
        <p className="text-slate-400">
          Vérifiez que le serveur Mosaik est démarré, puis rechargez la page.
        </p>
      </Shell>
    );
  }

  if (state.kind === "no-access") {
    return (
      <Shell>
        <h1 className="text-2xl font-bold">{state.event.name}</h1>
        <p className="rounded-lg bg-amber-950 px-4 py-3 text-amber-200">
          Cette régie est protégée. Ouvrez le lien de secours reçu à la création
          de l’événement, ou créez un nouvel événement.
        </p>
        <Link href="/create" className="text-indigo-400 hover:underline">
          Créer un événement
        </Link>
      </Shell>
    );
  }

  const { event, token } = state;
  const joinUrl = origin ? `${origin}/j/${event.slug}` : null;
  const backupUrl = origin
    ? `${origin}/control/${event.slug}#token=${token}`
    : null;
  const onLocalhost = origin ? isLocalHost(new URL(origin).hostname) : false;

  return (
    <Shell>
      <header className="space-y-1">
        <p className="text-sm uppercase tracking-widest text-slate-400">
          Régie
        </p>
        <h1 className="text-3xl font-bold">{event.name}</h1>
        <p className="text-sm text-slate-400">
          {event.rows} rangs × {event.cols} sièges = {event.rows * event.cols}{" "}
          places · {event.status === "LIVE" ? "En cours" : "Terminé"}
        </p>
      </header>

      <CuePanel slug={event.slug} token={token} />

      <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="font-semibold">Faites scanner ce QR code</h2>

        {joinUrl && (
          <div className="mx-auto w-fit rounded-xl bg-white p-4">
            <QRCodeSVG value={joinUrl} size={224} level="M" />
          </div>
        )}

        <div className="text-center">
          <p className="text-sm text-slate-400">ou saisir le code</p>
          <p className="font-mono text-3xl font-bold tracking-[0.3em]">
            {event.slug}
          </p>
        </div>

        {joinUrl && (
          <div className="space-y-2">
            <p className="break-all text-center text-sm text-slate-400">
              {joinUrl}
            </p>
            <div className="flex justify-center">
              <CopyButton text={joinUrl} label="Copier le lien" />
            </div>
          </div>
        )}

        {onLocalhost && (
          <p className="rounded-lg bg-amber-950 px-4 py-3 text-sm text-amber-200">
            Ce QR code pointe vers « localhost » : il ne fonctionnera pas sur un
            téléphone. Pour les vrais tests, ouvrez la régie avec l’adresse de
            votre PC sur le réseau local ou avec un tunnel HTTPS.
          </p>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border border-slate-800 p-5">
        <h2 className="font-semibold">Lien de secours</h2>
        <p className="text-sm text-slate-400">
          Il donne le contrôle total de l’événement. Gardez-le pour reprendre la
          régie depuis un autre appareil ou après avoir vidé votre navigateur.
          Ne le partagez pas.
        </p>
        {backupUrl && (
          <CopyButton text={backupUrl} label="Copier le lien de secours" />
        )}
      </section>

      <p className="text-sm text-slate-500">
        L’aperçu en direct et les autres effets arrivent aux étapes suivantes.
      </p>
    </Shell>
  );
}
