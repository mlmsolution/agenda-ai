<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Regole operative di Agenda AI

- Lavora esclusivamente in `C:/Codex/agenda-ai` e nell'ambiente locale o DEMO dedicato.
- Ogni trasferimento, deploy, sincronizzazione o modifica in produzione spetta esclusivamente all'utente e avviene manualmente.
- Prima di ogni commit e push mostra il riepilogo e attendi conferma esplicita. Richiedi conferma per il primo deploy DEMO e per attivazioni a pagamento.
- Mantieni `develop` per lo sviluppo e la DEMO e `main` come riferimento del rilascio manuale. Disattiva le pubblicazioni automatiche.
- Conserva segreti solo in configurazioni locali ignorate o nei pannelli dei servizi. Evita credenziali, dati personali, audio, trascrizioni e dati Calendar in sorgenti, documentazione e log.
- Usa due account autorizzati e calendari dedicati per i test reali. Ottieni il consenso esplicito prima di qualsiasi scrittura su un calendario reale personale.
- Verifica lint, tipi, build e test applicabili prima di chiudere una modifica. Distingui verifiche simulate da verifiche sui servizi reali.
- Mantieni qui solo convenzioni e conoscenze verificate. Documenta le decisioni e le procedure in `docs/`. Nel report finale elenca gli eventuali file da trasferire manualmente e i controlli dopo il rilascio.

## Base di sviluppo

- Next.js App Router in `src/app`, TypeScript e Tailwind. Node.js 24 e pnpm con versione fissata in `package.json` e lockfile nel repository.
- Usa `pnpm install --frozen-lockfile`, poi `pnpm dev`. La base locale usa l'interfaccia di loopback. Per i test esegui prima `pnpm build`.
- Mantieni pubbliche soltanto le variabili destinate al browser. Il service worker può memorizzare soltanto risorse pubbliche e deve escludere dati personali, sessioni, token e appuntamenti.

## Lingua della PWA

- Usa l’italiano per ogni testo dell’app visibile o pronunciato all’utente, anche nella landing, nella dashboard, nell’area amministrativa e nelle anteprime.
- Localizza navigazione, metadati, etichette di accessibilità, notifiche, conferme, validazione, schermate di errore e contenuti offline. Usa `lang="it"` nel documento e `it-IT` per la formattazione di date, orari e numeri e per la sintesi vocale.
- Gestisci i comandi vocali e scritti in italiano e rispondi in italiano. Conserva come inseriti nomi propri, titoli degli appuntamenti e altri contenuti utente. Presenta gli errori dei servizi esterni con messaggi applicativi in italiano.

## Interfaccia dimostrativa

- Le schermate `/demo` usano dati inventati in memoria, distinti per profilo. Ruoli, consumi, inviti, collegamenti e voce sono simulati. Mantieni il codice e i dati dimostrativi separati dai futuri percorsi autenticati.
- Il service worker usa la rete per le navigazioni e conserva solo `/offline.html`. Le route di autenticazione e API sono escluse. Imposta `private, no-store` per le future risposte private anche a livello HTTP.
