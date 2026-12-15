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
- Il service worker usa la rete per le navigazioni e conserva solo `/offline.html`. Escludi le route private, di autenticazione e API. Usa `private, no-store` sulle risposte private.

## Accesso alla beta

- Il progetto Supabase Free dedicato ad Agenda AI è l’ambiente DEMO. Usa migrazioni versionate, RLS sulle tabelle dei profili e lo schema `agenda_private` per inviti e configurazioni.
- `/demo` è pubblica. `/agenda` verifica sul server la sessione e il profilo attivo. Il service worker esclude anche `/accedi` e `/agenda`. Le istruzioni per riprodurre l’ambiente sono in `docs/fase-3.md`.
- Tieni separati il client Google di login e quello per Calendar. Configura gli indirizzi autorizzati solo nel database DEMO e nel pannello Google. Conserva le credenziali in `.env.local` ignorato da Git o nei pannelli dei servizi.

## Google Calendar

- Le operazioni Calendar passano dal server, verificano il profilo attivo e usano l’autorizzazione Google dello stesso utente. Cifra i token lato server e applica RLS alle connessioni e alle richieste. Non persistere gli appuntamenti nell’app.
- Nella modalità diretta, creazione e spostamento completi sono autorizzati dal comando dell’utente. Le cancellazioni richiedono sempre conferma esplicita. Nella modalità Supabase, le scritture mantengono la conferma. Le operazioni dell’app non inviano inviti. Mantieni i controlli di disponibilità nel backend e usa Europe/Rome come fuso dell’agenda. La procedura tecnica è in `docs/fase-4.md`.

## Assistente

- Il modello interpreta la richiesta. Le verifiche e le scritture passano dall’API Calendar esistente. In modalità diretta, creazione e spostamento usano il comando completo come autorizzazione. Le cancellazioni usano una proposta legata all’utente e una conferma esplicita.
- Applica il limite audio e riserva quota e budget prima di chiamare OpenAI. Conserva nel database solo i dati di consumo. Audio, trascrizioni e proposte rimangono in memoria. Il flusso di configurazione è in `docs/fase-5.md`.

- La modalità `AGENDA_MODE=direct` usa una sessione Google cifrata e temporanea. Configura gli indirizzi autorizzati solo nelle variabili private del server. Mantieni la compatibilità con la modalità Supabase. La procedura è in `docs/modalita-diretta.md`.

## Build DEMO Cloudflare

- Usa `pnpm run build:cloudflare`: lo script esclude temporaneamente i file `.env` dalla build OpenNext e li ripristina. Non costruire direttamente con OpenNext quando sono presenti segreti locali. Non avviare l'app locale durante questa build. Configura i segreti separatamente nel Worker. Dettagli in `docs/cloudflare-demo.md`.
- Su Windows il bundle OpenNext usa `nodeLinker: hoisted`. `pnpm run check:cloudflare` misura il bundle senza pubblicarlo. Il Worker DEMO è `agenda-ai-demo`, con OpenAI disattivato e log Workers disabilitati.
- Per Workers usa `cipher.update(testo, "utf8")` nella cifratura AES-GCM e il flag `fetch_redirect_error` per mantenere `redirect: "error"` sulle chiamate Google. Queste differenze sono state verificate nel runtime e nel login HTTPS della DEMO.
