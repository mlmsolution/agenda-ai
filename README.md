# Agenda AI

Assistente vocale per Google Calendar. La Fase 2 include un’anteprima interattiva in italiano con profili, calendari, preferenze e consumi di esempio.

## Avvio locale

Ambiente verificato con Windows 11, Node.js 24.22.1, pnpm 11.25.0 e Git 2.55.0.

```powershell
Set-Location 'C:/Codex/agenda-ai'
pnpm install --frozen-lockfile
pnpm dev
```

Apri [la pagina iniziale](http://localhost:3000/) o [il riepilogo demo](http://localhost:3000/demo). L’anteprima funziona senza credenziali.

## Prova guidata

1. Apri l’Assistente come Elia. Premi il microfono due volte per ottenere una trascrizione di esempio, oppure seleziona un comando scritto.
2. Invia la richiesta delle 10:30, scegli un orario alternativo e conferma.
3. Controlla l’evento nel Calendario. Passa al profilo Nora per vedere un’agenda separata.
4. Come Elia, apri Amministrazione dal menu laterale o da Impostazioni su smartphone. Prova quota, invito fittizio, budget e sospensione.
5. Apri Impostazioni per cambiare tema o vedere le opzioni di installazione della PWA.

Il calendario di esempio è ancorato al 10 novembre 2026. Profili, appuntamenti, comandi e inviti sono in memoria e si azzerano ricaricando la scheda. Il browser conserva soltanto il tema e la pagina offline pubblica. L’anteprima simula la voce, Google Calendar, l’amministrazione e i costi. Autenticazione, autorizzazione reale e API esterne appartengono alle fasi successive.

## Verifiche

```powershell
pnpm lint
pnpm build
pnpm typecheck
pnpm test
```

Il test HTTP avvia la build su una porta di loopback e controlla le schermate italiane, il manifest, le icone e gli header del service worker. Gli altri test verificano calendario, conflitti e comportamento offline simulato.

## Progetto

- [Piano tecnico](docs/piano-tecnico.md)
- [Configurazione dei servizi e rilascio](docs/rilascio.md)
- [Istruzioni operative](AGENTS.md)
