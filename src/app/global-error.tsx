"use client";

import "./globals.css";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="it">
      <body>
        <title>Errore | Agenda AI</title>
        <main className="grid min-h-dvh place-items-center px-6 py-12">
          <section className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900 sm:p-12">
            <h1 className="text-4xl font-semibold tracking-tight">
              Si è verificato un errore
            </h1>
            <p className="mt-4 text-slate-600 dark:text-slate-300">
              Agenda AI non è riuscita a caricare la pagina.
            </p>
            <button
              className="mt-6 rounded-lg bg-violet-700 px-4 py-2 font-semibold text-white hover:bg-violet-800"
              type="button"
              onClick={retry}
            >
              Riprova
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
