"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SLUG_LENGTH, isValidSlug, normalizeSlug } from "@mosaik/shared";

interface JoinByCodeProps {
  /** Page de destination : `${basePath}/CODE`. */
  basePath?: string;
  buttonLabel?: string;
}

export function JoinByCode({
  basePath = "/j",
  buttonLabel = "Rejoindre",
}: JoinByCodeProps) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const slug = normalizeSlug(code);
    if (!isValidSlug(slug)) {
      setError(`Code invalide : ${SLUG_LENGTH} caractères, sans 0, 1, I ni O.`);
      return;
    }
    router.push(`${basePath}/${slug}`);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setError(null);
          }}
          maxLength={SLUG_LENGTH}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          placeholder="ABCD2345"
          aria-label="Code de l’événement"
          className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 font-mono text-lg uppercase tracking-widest placeholder:text-slate-600"
        />
        <button
          type="submit"
          className="rounded-lg bg-slate-800 px-4 py-3 font-medium hover:bg-slate-700"
        >
          {buttonLabel}
        </button>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  );
}
