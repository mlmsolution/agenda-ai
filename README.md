# Agenda AI

Assistente vocale per Google Calendar. La beta privata usa Google e Supabase per l’accesso su invito. La demo pubblica mostra il calendario e l’assistente con dati inventati.

## Avvio locale

Ambiente verificato con Windows 11, Node.js 24.22.1, pnpm 11.25.0 e Git 2.55.0.

```powershell
Set-Location 'C:/Codex/agenda-ai'
pnpm install --frozen-lockfile
pnpm dev
```

Apri [l’accesso alla beta](http://localhost:3000/accedi) con un account Google autorizzato oppure [il riepilogo demo](http://localhost:3000/demo).

## Prova guidata

1. Apri l’Assistente come Elia. Premi il microfono due volte per ottenere una trascrizione di esempio, oppure seleziona un comando scritto.
2. Invia la richiesta delle 10:30, scegli un orario alternativo e conferma.
3. Controlla l’evento nel Calendario. Passa al profilo Nora per vedere un’agenda separata.
4. Come Elia, apri Amministrazione dal menu laterale o da Impostazioni su smartphone. Prova quota, invito fittizio, budget e sospensione.
5. Apri Impostazioni per cambiare tema o vedere le opzioni di installazione della PWA.

Il calendario di esempio è ancorato al 10 novembre 2026. Nella demo, profili, appuntamenti, comandi e inviti si azzerano ricaricando la scheda. Nella beta, Supabase conserva profilo, preferenze e quota personale. Google Calendar si collega dalle impostazioni con un consenso separato. La [guida della Fase 4](docs/fase-4.md) descrive la configurazione e l’API degli appuntamenti.

L’assistente privato registra o riceve richieste scritte in italiano. La [guida della Fase 5](docs/fase-5.md) descrive configurazione, costi e collaudo.

La [modalità diretta](docs/modalita-diretta.md) usa Google Calendar senza Supabase e OpenAI.

## Verifiche

```powershell
pnpm lint
pnpm build
pnpm typecheck
pnpm test
```

I test HTTP usano la build locale e verificano route private, logout e risorse PWA. I test PostgreSQL applicano la migrazione con identità fittizie e verificano inviti, ruoli, isolamento e persistenza delle preferenze.

## Progetto

- [Piano tecnico](docs/piano-tecnico.md)
- [Database e accesso Google](docs/fase-3.md)
- [Configurazione dei servizi e rilascio](docs/rilascio.md)
- [Istruzioni operative](AGENTS.md)
