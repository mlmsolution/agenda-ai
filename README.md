# Agenda AI

Assistente vocale per Google Calendar. La Fase 1 contiene la base Next.js locale e la documentazione della Beta 0.1.

## Avvio locale

Ambiente verificato con Windows 11, Node.js 24.22.1, pnpm 11.25.0 e Git 2.55.0.

```powershell
Set-Location 'C:/Codex/agenda-ai'
pnpm install --frozen-lockfile
pnpm dev
```

Apri [localhost:3000](http://localhost:3000). La base locale funziona senza credenziali.

## Verifiche

```powershell
pnpm lint
pnpm build
pnpm typecheck
pnpm test
```

Il test di avvio usa la build già compilata, avvia il server su una porta locale scelta dal sistema e controlla la risposta HTML.

## Progetto

- [Piano tecnico](docs/piano-tecnico.md)
- [Configurazione dei servizi e rilascio](docs/rilascio.md)
- [Istruzioni operative](AGENTS.md)
