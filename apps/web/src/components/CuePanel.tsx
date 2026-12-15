"use client";

import { useState } from "react";
import {
  DEFAULT_CUE_LEAD_MS,
  MAX_TRANSITIONS_PER_SECOND,
  MIN_CUE_INTERVAL_MS,
  type CueDefinition,
} from "@mosaik/shared";
import {
  useControlSession,
  type ScheduleOutcome,
} from "@/hooks/useControlSession";

const PRESETS = [
  { label: "Rouge", color: "#ff0000" },
  { label: "Vert", color: "#00ff00" },
  { label: "Bleu", color: "#0000ff" },
  { label: "Violet", color: "#8b5cf6" },
  { label: "Blanc", color: "#ffffff" },
];

const LEADS = [1000, 2000, 3000, 5000];

function describeOutcome(outcome: ScheduleOutcome, label: string) {
  if (outcome.ok) return { ok: true, text: `${label} : programmé.` };

  switch (outcome.error) {
    case "TOO_FAST":
      return {
        ok: false,
        text: "Trop rapide : une consigne est déjà programmée à cet instant ou juste avant.",
      };
    case "RATE_LIMITED":
      return {
        ok: false,
        text: "Trop de consignes d’affilée. Patientez un instant.",
      };
    case "NOT_CONNECTED":
    case "TIMEOUT":
      return { ok: false, text: "Connexion instable. Réessayez." };
    case "EVENT_ENDED":
      return { ok: false, text: "L’événement est terminé." };
    default:
      return { ok: false, text: "Consigne refusée." };
  }
}

export function CuePanel({ slug, token }: { slug: string; token: string }) {
  const session = useControlSession(slug, token);
  const [color, setColor] = useState("#ff0000");
  const [leadMs, setLeadMs] = useState(DEFAULT_CUE_LEAD_MS);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  async function send(definition: CueDefinition, label: string) {
    setBusy(true);
    const outcome = await session.scheduleCue(definition, leadMs);
    setFeedback(describeOutcome(outcome, label));
    // Petite pause locale : évite d'envoyer ce que le serveur refuserait de toute façon.
    setTimeout(() => setBusy(false), MIN_CUE_INTERVAL_MS);
  }

  if (session.fatalError) {
    return (
      <section className="rounded-2xl border border-red-800 bg-red-950 p-5 text-sm text-red-200">
        Connexion à la régie refusée ({session.fatalError}). Rouvrez le lien de
        secours.
      </section>
    );
  }

  const disabled = busy || session.status !== "connected";

  return (
    <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Spectacle</h2>
        <span
          className={`text-xs ${
            session.status === "connected"
              ? "text-emerald-400"
              : "text-amber-300"
          }`}
        >
          {session.status === "connected"
            ? "● Régie connectée"
            : "● Connexion en cours…"}
        </span>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-medium">Couleur unie</p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            aria-label="Choisir une couleur"
            className="h-11 w-14 cursor-pointer rounded-lg border border-slate-700 bg-slate-950"
          />
          {PRESETS.map((preset) => (
            <button
              key={preset.color}
              type="button"
              onClick={() => setColor(preset.color)}
              className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
            >
              <span
                className="mr-2 inline-block h-3 w-3 rounded-full align-middle ring-1 ring-slate-500"
                style={{ backgroundColor: preset.color }}
              />
              {preset.label}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-400">
          Départ dans
          <select
            value={leadMs}
            onChange={(e) => setLeadMs(Number(e.target.value))}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1"
          >
            {LEADS.map((lead) => (
              <option key={lead} value={lead}>
                {lead / 1000} s
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={disabled}
          onClick={() => send({ type: "SOLID", params: { color } }, "Couleur")}
          className="rounded-xl bg-indigo-500 px-4 py-3 font-semibold hover:bg-indigo-400 disabled:opacity-50"
        >
          Lancer la couleur
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => send({ type: "BLACKOUT", params: {} }, "Noir")}
          className="rounded-xl border border-slate-600 px-4 py-3 font-semibold hover:bg-slate-800 disabled:opacity-50"
        >
          Noir (arrêt)
        </button>
      </div>

      {feedback && (
        <p
          className={`text-sm ${feedback.ok ? "text-emerald-400" : "text-red-400"}`}
        >
          {feedback.text}
        </p>
      )}

      <p className="text-xs text-slate-500">
        Sécurité : au plus {MAX_TRANSITIONS_PER_SECOND} changements par seconde,
        imposés par le serveur. Le départ est décalé pour que tous les
        téléphones aient reçu la consigne.
      </p>
    </section>
  );
}
