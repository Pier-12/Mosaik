"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { GRID_LIMITS, createEventSchema } from "@mosaik/shared";
import { ApiError, createEvent } from "@/lib/api";
import { saveAdminToken } from "@/lib/organizer-storage";

type FieldName = "name" | "rows" | "cols";
type FieldErrors = Partial<Record<FieldName, string>>;

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-lg";

function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "NETWORK_ERROR") {
      return "Impossible de joindre le serveur. Est-il démarré ?";
    }
    if (error.code === "TOO_MANY_REQUESTS") {
      return "Trop de créations d’affilée. Réessayez dans un moment.";
    }
    if (error.code === "INVALID_INPUT") {
      return "Le serveur a refusé les informations saisies.";
    }
  }
  return "Une erreur inattendue est survenue.";
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="font-medium">{label}</span>
      {children}
      {hint && !error && (
        <span className="block text-sm text-slate-400">{hint}</span>
      )}
      {error && <span className="block text-sm text-red-400">{error}</span>}
    </label>
  );
}

export default function CreateEventPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [rows, setRows] = useState("10");
  const [cols, setCols] = useState("10");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const capacity = Number(rows) * Number(cols);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);

    const parsed = createEventSchema.safeParse({
      name,
      rows: Number(rows),
      cols: Number(cols),
    });

    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (
          (field === "name" || field === "rows" || field === "cols") &&
          !next[field]
        ) {
          next[field] = issue.message;
        }
      }
      setErrors(next);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const created = await createEvent(parsed.data);
      saveAdminToken(created.slug, created.adminToken);
      router.push(`/control/${created.slug}`);
    } catch (error) {
      setServerError(describeError(error));
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-8 px-6 py-10">
      <div className="space-y-2">
        <Link href="/" className="text-sm text-slate-400 hover:text-slate-200">
          ← Accueil
        </Link>
        <h1 className="text-3xl font-bold">Créer un événement</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        <Field label="Nom de l’événement" error={errors.name}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder="Soirée du BDE"
            className={inputClass}
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Rangs" error={errors.rows}>
            <input
              type="number"
              inputMode="numeric"
              min={GRID_LIMITS.min}
              max={GRID_LIMITS.max}
              value={rows}
              onChange={(e) => setRows(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Sièges par rang" error={errors.cols}>
            <input
              type="number"
              inputMode="numeric"
              min={GRID_LIMITS.min}
              max={GRID_LIMITS.max}
              value={cols}
              onChange={(e) => setCols(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        {Number.isFinite(capacity) && capacity > 0 && (
          <p className="text-sm text-slate-400">
            Capacité : {capacity} places (maximum {GRID_LIMITS.max} ×{" "}
            {GRID_LIMITS.max}).
          </p>
        )}

        {serverError && (
          <p className="rounded-lg bg-red-950 px-4 py-3 text-sm text-red-300">
            {serverError}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-indigo-500 px-5 py-4 text-lg font-semibold hover:bg-indigo-400 disabled:opacity-50"
        >
          {submitting ? "Création…" : "Créer l’événement"}
        </button>
      </form>
    </main>
  );
}
