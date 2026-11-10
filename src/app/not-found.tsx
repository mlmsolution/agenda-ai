import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Pagina non trovata | Agenda AI",
};

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-12">
      <section className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900 sm:p-12">
        <h1 className="text-4xl font-semibold tracking-tight">
          Pagina non trovata
        </h1>
        <p className="mt-4 text-slate-600 dark:text-slate-300">
          Controlla l’indirizzo o torna alla pagina iniziale.
        </p>
        <Link
          className="mt-6 inline-block font-semibold text-violet-700 underline dark:text-violet-300"
          href="/"
        >
          Torna alla pagina iniziale
        </Link>
      </section>
    </main>
  );
}
