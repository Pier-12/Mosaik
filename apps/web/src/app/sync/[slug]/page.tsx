"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { normalizeSlug } from "@mosaik/shared";
import { useAudienceSession } from "@/hooks/useAudienceSession";

function quality(uncertaintyMs: number): { label: string; className: string } {
  if (uncertaintyMs <= 20)
    return { label: "Bonne", className: "text-emerald-400" };
  if (uncertaintyMs <= 50)
    return { label: "Moyenne", className: "text-amber-300" };
  return { label: "Faible", className: "text-red-400" };
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
      <dt className="text-xs uppercase tracking-wide text-slate-400">
        {label}
      </dt>
      <dd className="mt-1 font-mono text-lg">{value}</dd>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default function SyncLabPage() {
  const params = useParams<{ slug: string }>();
  const slug = normalizeSlug(params.slug);
  const { status, fatalError, event, clock, clockEstimate, resync } =
    useAudienceSession(slug);
  const [metronome, setMetronome] = useState(false);

  const readoutRef = useRef<HTMLParagraphElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const overlayTimeRef = useRef<HTMLParagraphElement>(null);

  // À chaque image de l'écran : affiche l'heure serveur (secondes.millisecondes)
  // et, si le test visuel est actif, alterne blanc/noir à chaque seconde pleine.
  // Écrire directement dans le DOM évite 60 rendus React par seconde.
  useEffect(() => {
    let frame = 0;

    function render(frameTime: number) {
      const serverTime = clock.fromPerfTime(frameTime);
      const seconds = Math.floor(serverTime / 1000);
      const text = `${String(seconds % 60).padStart(2, "0")}.${String(
        Math.floor(serverTime % 1000),
      ).padStart(3, "0")}`;

      if (readoutRef.current) readoutRef.current.textContent = text;
      if (overlayRef.current) {
        overlayRef.current.style.backgroundColor =
          seconds % 2 === 0 ? "#ffffff" : "#000000";
        if (overlayTimeRef.current) overlayTimeRef.current.textContent = text;
      }
      frame = requestAnimationFrame(render);
    }

    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  }, [clock]);

  if (fatalError) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
        <h1 className="text-2xl font-bold">Connexion refusée</h1>
        <p className="text-slate-400">
          Cet événement est introuvable, terminé ou expiré.
        </p>
        <Link href="/sync" className="text-indigo-400 hover:underline">
          Choisir un autre code
        </Link>
      </main>
    );
  }

  // Écart entre l'horloge du téléphone (heure locale) et celle du serveur.
  const skewMs = clockEstimate
    ? performance.timeOrigin - clockEstimate.offsetMs
    : null;
  const grade = clockEstimate ? quality(clockEstimate.uncertaintyMs) : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-6 py-8">
      <header className="space-y-1">
        <Link
          href="/sync"
          className="text-sm text-slate-400 hover:text-slate-200"
        >
          ← Autre code
        </Link>
        <h1 className="text-2xl font-bold">Test de synchronisation</h1>
        <p className="text-sm text-slate-400">
          {event ? event.name : "Connexion…"} ·{" "}
          {status === "connected" ? "connecté" : "connexion en cours"}
        </p>
      </header>

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-center">
        <p className="text-xs uppercase tracking-widest text-slate-400">
          Heure du serveur (s.ms)
        </p>
        <p
          ref={readoutRef}
          className="mt-2 font-mono text-6xl font-bold tabular-nums"
        >
          --.---
        </p>
        <p className="mt-3 text-sm">
          {clockEstimate && grade ? (
            <>
              Précision : <span className={grade.className}>{grade.label}</span>{" "}
              (± au plus {clockEstimate.uncertaintyMs.toFixed(1)} ms)
            </>
          ) : (
            <span className="text-slate-400">
              En attente des premières mesures…
            </span>
          )}
        </p>
      </section>

      {clockEstimate && skewMs !== null && (
        <dl className="grid grid-cols-2 gap-3">
          <Stat
            label="Aller-retour"
            value={`${clockEstimate.rttMs.toFixed(1)} ms`}
            hint="du meilleur échantillon"
          />
          <Stat
            label="Marge d'erreur"
            value={`± ${clockEstimate.uncertaintyMs.toFixed(1)} ms`}
            hint="maximum théorique"
          />
          <Stat
            label="Gigue"
            value={`${clockEstimate.jitterMs.toFixed(1)} ms`}
            hint="entre les meilleures mesures"
          />
          <Stat
            label="Mesures"
            value={String(clockEstimate.sampleCount)}
            hint="dans la fenêtre"
          />
          <div className="col-span-2">
            <Stat
              label="Horloge de cet appareil"
              value={`${Math.abs(skewMs).toFixed(0)} ms ${skewMs >= 0 ? "d’avance" : "de retard"}`}
              hint="sur le serveur : c’est pourquoi on n’utilise jamais l’heure des téléphones"
            />
          </div>
        </dl>
      )}

      <section className="space-y-3">
        <button
          type="button"
          onClick={resync}
          disabled={status !== "connected"}
          className="w-full rounded-xl border border-slate-700 px-5 py-3 font-medium hover:bg-slate-800 disabled:opacity-50"
        >
          Refaire les mesures
        </button>

        <div className="space-y-2 rounded-xl border border-amber-700 bg-amber-950 p-4 text-sm text-amber-100">
          <p>
            Le test visuel alterne{" "}
            <strong>blanc et noir à chaque seconde</strong> (un flash toutes les
            2 secondes). Ne l’utilisez pas si vous êtes photosensible.
          </p>
          <button
            type="button"
            onClick={() => setMetronome(true)}
            disabled={!clockEstimate}
            className="w-full rounded-lg bg-amber-600 px-4 py-3 font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
          >
            Lancer le test visuel
          </button>
        </div>
      </section>

      <section className="space-y-2 text-sm text-slate-400">
        <h2 className="font-semibold text-slate-200">
          Comment comparer deux appareils
        </h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Ouvrez cette page avec le même code sur chaque appareil.</li>
          <li>Posez-les côte à côte et lancez le test visuel sur tous.</li>
          <li>
            Filmez-les ensemble en ralenti (240 images/s si possible), puis
            avancez image par image : le nombre d’images entre deux changements
            de couleur donne l’écart (1 image ≈ 4 ms à 240 i/s).
          </li>
        </ol>
      </section>

      {metronome && (
        <div
          ref={overlayRef}
          onClick={() => setMetronome(false)}
          style={{ backgroundColor: "#000000" }}
          className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center"
        >
          <p
            ref={overlayTimeRef}
            className="font-mono text-7xl font-bold tabular-nums text-white mix-blend-difference"
          />
          <p className="mt-8 text-sm text-white mix-blend-difference">
            Touchez l’écran pour arrêter
          </p>
        </div>
      )}
    </main>
  );
}
