import Link from "next/link";
import { JoinByCode } from "@/components/JoinByCode";

export default function SyncIndexPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-12">
      <div className="space-y-2">
        <Link href="/" className="text-sm text-slate-400 hover:text-slate-200">
          ← Accueil
        </Link>
        <h1 className="text-3xl font-bold">Test de synchronisation</h1>
        <p className="text-slate-400">
          Saisissez le code d’un événement existant. Ouvrez cette page sur
          plusieurs appareils avec le même code pour comparer leurs horloges.
        </p>
      </div>
      <JoinByCode basePath="/sync" buttonLabel="Tester" />
    </main>
  );
}
