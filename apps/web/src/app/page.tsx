import Link from "next/link";
import { JoinByCode } from "@/components/JoinByCode";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-10 px-6 py-12">
      <header className="space-y-3">
        <h1 className="text-5xl font-bold tracking-tight">Mosaik</h1>
        <p className="text-xl text-slate-300">Votre public devient l’écran.</p>
      </header>

      <Link
        href="/create"
        className="rounded-xl bg-indigo-500 px-5 py-4 text-center text-lg font-semibold hover:bg-indigo-400"
      >
        Créer un événement
      </Link>

      <section className="space-y-3 border-t border-slate-800 pt-8">
        <h2 className="font-semibold">Vous êtes spectateur ?</h2>
        <p className="text-sm text-slate-400">
          Scannez le QR code de l’organisateur, ou saisissez le code de
          l’événement.
        </p>
        <JoinByCode />
      </section>

      <footer className="text-center">
        <Link
          href="/sync"
          className="text-sm text-slate-500 hover:text-slate-300"
        >
          Outil de test : synchronisation d’horloge
        </Link>
      </footer>
    </main>
  );
}
