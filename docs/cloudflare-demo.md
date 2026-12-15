# DEMO Cloudflare

Il repository pubblico è https://github.com/mlmsolution/agenda-ai, branch `develop`.
Il Worker dedicato è denominato `agenda-ai-demo`. Non è un rilascio di produzione.

## Build e sicurezza

Installare con `pnpm install --frozen-lockfile`. Eseguire `pnpm run build:cloudflare`
e `pnpm run check:cloudflare` per costruire e misurare il bundle senza pubblicarlo.
OpenNext 1.21.0 supporta la versione Next.js del progetto. Su Windows si usa
`nodeLinker: hoisted` per evitare i link simbolici non consentiti.

OpenNext può incorporare i file `.env` nel bundle server. Lo script di build li
sposta temporaneamente in file locali ignorati `.cloudflare-hold-*` e li ripristina
al termine, anche in caso di errore. Non avviare contemporaneamente l'app locale.
Se il processo viene terminato forzatamente, ripristinare il nome originale dei
file sospesi prima di ricominciare. Non caricare i file sospesi sul provider.

I segreti vanno configurati solo nelle variabili cifrate del Worker:
`GOOGLE_CALENDAR_CLIENT_SECRET`, `GOOGLE_TOKEN_ENCRYPTION_KEY` e
`AGENDA_ALLOWED_EMAILS`. Configurare anche `GOOGLE_CALENDAR_CLIENT_ID` e `APP_URL`
con l'origine HTTPS effettivamente assegnata. Non servono chiavi Supabase o OpenAI
per la modalità diretta. `OPENAI_PAID_ENABLED` rimane `false`.

Il bundle non abilita log Workers né storage R2, D1 o KV. La modalità diretta
mantiene la sessione Google temporanea nel cookie cifrato. Nessun dato privato
deve essere aggiunto alla cache PWA. Disabilitare i deploy automatici nella
configurazione di Workers Builds; usare solo pubblicazioni manuali autorizzate.

## Configurazione e collaudo HTTPS

Registrare nel client Google Calendar esistente il redirect esatto
`https://<host-demo>/api/google/calendar/callback`, preservando il redirect locale.
Verificare il piano Free e il limite del bundle prima di qualsiasi caricamento.
Non attivare piani a pagamento per superare eventuali limiti.

Verifica locale del 15 dicembre 2026: build OpenNext riuscita, caricamento simulato
Wrangler di 5739,13 KiB (gzip 1665,21 KiB), nessun valore delle credenziali locali
presente nei file generati. Nel runtime Workers locale landing, demo, manifest e
service worker rispondono 200; la pagina privata anonima rimanda all'accesso e
l'API Calendar anonima risponde 401 con `private, no-store`. Lint, tipi e 26 test
automatici superati. Queste prove non verificano ancora OAuth o voce su HTTPS.

Dopo la pubblicazione verificare HTTPS, manifest, assenza di cache sulle route
private, accesso Google autorizzato e rifiuto degli utenti estranei. Sul telefono
provare microfono, voce italiana e ritorno all'ascolto. Usare esclusivamente il
calendario Agenda AI Test per scritture di collaudo, senza invitati.

Per un futuro trasferimento manuale in produzione servono i sorgenti del branch,
gli asset pubblici, `package.json`, lockfile, workspace, configurazione Next.js,
OpenNext, Wrangler e script di build. I segreti vanno inseriti separatamente nel
pannello di destinazione. Ripetere tutti i controlli HTTPS e OAuth dopo il rilascio.
