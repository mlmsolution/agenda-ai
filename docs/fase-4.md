# Fase 4 · Google Calendar nella beta

## Configurazione DEMO

1. Attivare Google Calendar API nel progetto DEMO. Nel client web Calendar mantenere il redirect esatto `http://localhost:3000/api/google/calendar/callback`. La schermata di consenso rimane in modalità Testing.
2. Applicare alla DEMO, dopo la migrazione della Fase 3, `supabase/migrations/20261111000100_calendar_connections.sql`. Se si usa SQL Editor, verificare lo schema e registrare il passaggio nel runbook. Non riapplicare la migrazione a uno schema già aggiornato.
3. Usare le variabili server già documentate in `.env.example`. `GOOGLE_TOKEN_ENCRYPTION_KEY` deve contenere 32 byte codificati in base64 o 64 caratteri esadecimali. Custodire la stessa chiave per tutte le istanze dell'ambiente e mantenere separati i segreti di produzione.
4. Accedere alla beta e aprire Impostazioni. Scegliere **Collega Google Calendar**, poi lo stesso account Google usato per il login e concedere i permessi richiesti. Per le prove usare un calendario secondario dedicato e appuntamenti senza invitati.

I permessi richiesti sono `openid` per verificare il soggetto Google, `calendar.calendarlist.readonly` per l'elenco e `calendar.events.owned` per gli appuntamenti dei calendari di proprietà. Il consenso usa state e PKCE. I token Google sono cifrati con AES-256-GCM e legati all'ID Supabase. In Supabase la RLS permette al singolo account attivo di accedere soltanto al proprio testo cifrato. Il server decifra e rinnova i token; la risposta applicativa non li include. La DEMO pubblica continua a usare dati simulati.

Google può far scadere i refresh token dei progetti esterni in modalità Testing dopo sette giorni. In caso di revoca o scadenza il backend richiede un nuovo collegamento. Google specifica che la revoca invalida le autorizzazioni Google dello stesso progetto per quell'utente, anche per altri client OAuth del progetto. In DEMO il login usa Supabase e può richiedere un nuovo consenso Google al successivo accesso. Per isolare la revoca a livello Google in un futuro rilascio servono progetti Google distinti. [OAuth web server](https://developers.google.com/identity/protocols/oauth2/web-server) · [Scope Calendar](https://developers.google.com/workspace/calendar/api/auth) · [Scadenza dei refresh token](https://developers.google.com/identity/protocols/oauth2#expiration).

## API server per la Fase 5

`GET /api/agenda/calendario` restituisce lo stato e i calendari disponibili. `POST` sullo stesso percorso riceve i comandi definiti da `CalendarCommand` in `src/calendar/contracts.ts`. Ogni chiamata verifica sessione e profilo attivo. Le POST richiedono origine dell'app e JSON. Gli ID dei calendari di destinazione e dei calendari usati per i conflitti vengono controllati ogni volta.

- `events` riceve calendario e intervallo RFC 3339. Google espande le ricorrenze nella vista richiesta.
- `availability` riceve calendario, calendari aggiuntivi e bozza. Restituisce disponibilità e fino a tre proposte a passi di 15 minuti, in una finestra di otto giorni. Rispetta orari, giorni di lavoro, margine e pausa 13:00–14:00 in Europe/Rome. Considera gli eventi occupati di intera giornata e le singole ricorrenze.
- `create` richiede conferma e un UUID per richiesta. Riutilizzare lo stesso UUID per ritentare la stessa creazione. Il backend verifica nuovamente l'orario e usa un ID Google deterministico con un registro di idempotenza. Le serie nuove supportano ripetizione giornaliera o settimanale da 2 a 12 occorrenze, controllate prima della scrittura.
- `update` e `delete` richiedono ID evento, ETag e conferma. L'ETag evita di sovrascrivere una modifica concorrente. Si possono modificare o eliminare singole occorrenze. La modifica di un'intera serie o di un evento di intera giornata va eseguita in Google Calendar. Per eventi con invitati o tipi speciali l'app blocca le modifiche. Le scritture non accettano liste di invitati e usano `sendUpdates=none`. [Events API](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert).

`confirmed: true` va inviato dopo conferma dell'utente nella UI. L'assistente futuro dovrà raccoglierla prima di invocare una mutazione. Il controllo e la scrittura sono richieste Google distinte: una scrittura esterna a Agenda AI può intervenire tra le due. La coda locale serializza le scritture dello stesso account nella singola istanza. Prima di una DEMO con più istanze verificare la concorrenza in quell'ambiente.

## Verifica e rilascio

L’11 novembre 2026 il collaudo con un account Google ha verificato consenso, lettura nelle tre viste, inserimento, conflitto con un evento esistente, scelta e salvataggio di un’alternativa, modifica ed eliminazione di un evento singolo e di una sola occorrenza ricorrente. La serie di prova è stata rimossa in Google Calendar. Il calendario dedicato è rimasto disponibile.

Il rinnovo è stato provato anticipando temporaneamente la scadenza lato applicazione e usando l’endpoint Google reale. Una seconda prova ha inviato all’endpoint un token fittizio e ha verificato il messaggio di ricollegamento, preservando la connessione vera. La revoca sul progetto Google e l’isolamento con due account Google reali restano da verificare.

Eseguire `pnpm lint`, `pnpm build`, `pnpm typecheck` e `pnpm test`. Verificare in DEMO il consenso, la lettura sul calendario dedicato, la creazione autorizzata, il conflitto e la scelta di un'alternativa, la modifica e l'eliminazione autorizzate, il rinnovo e la revoca. Usare entrambi gli account invitati per la prova reale di isolamento. Il server risponde con `private, no-store` e il service worker esclude i percorsi privati e API.

Un futuro rilascio manuale richiederà codice, dipendenze e migrazione. Configurare l'URL HTTPS e il redirect OAuth esatto nell'ambiente di destinazione. Dopo il rilascio verificare callback, segreti del runtime, RLS, isolamento, revoca, assenza di dati privati nella cache e ripetizione delle richieste. La compatibilità del nuovo flusso con Cloudflare Workers Free va verificata in DEMO prima di adottarlo.
