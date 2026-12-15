"use client";

import { useState } from "react";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      // Nécessite HTTPS ou localhost : indisponible en HTTP sur une adresse réseau.
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // presse-papiers indisponible
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium hover:bg-slate-800"
    >
      {copied ? "Copié ✓" : label}
    </button>
  );
}
