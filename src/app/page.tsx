export default function Home() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-12">
      <section className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900 sm:p-12">
        <p className="mb-4 text-sm font-semibold text-violet-700 dark:text-violet-300">
          Agenda AI · Ambiente di sviluppo
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
          La tua agenda, organizzata con la voce.
        </h1>
        <p className="mt-4 text-slate-600 dark:text-slate-300">
          Base locale della Beta 0.1. Le funzioni calendario e assistente vocale
          sono previste nelle prossime fasi.
        </p>
      </section>
    </main>
  );
}
