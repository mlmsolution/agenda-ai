# Database e accesso Google

## Stato e ambienti

La Fase 3 introduce le route private `/agenda`, `/agenda/impostazioni` e `/agenda/amministrazione`. La demo `/demo` resta pubblica e usa soltanto dati inventati in memoria.

La migrazione `supabase/migrations/20261110000100_agenda_accounts.sql` è stata applicata tramite SQL Editor al progetto Supabase DEMO dedicato, su piano Free in Europa. La versione è nel repository. Il dashboard delle migrazioni Supabase registra le applicazioni effettuate tramite il flusso CLI e può quindi mostrare una cronologia vuota.

Il provider Google e l’hook Before User Created sono configurati. L’invito ADMIN è attivo. Sono stati creati due client OAuth distinti, per il login e per il futuro collegamento Calendar. Le credenziali di Calendar sono nel file locale ignorato da Git.

## Configurazione Supabase

1. Aprire [Supabase](https://supabase.com/dashboard/organizations). Usare l’organizzazione dedicata Agenda AI con piano Free.
2. Creare il progetto `agenda-ai` in Europa. Inserire la password del database direttamente nel dashboard e conservarla in un gestore di password. Lasciare Data API attiva, disabilitare l’esposizione automatica di nuove tabelle e abilitare RLS automatica.
3. Nel SQL Editor del solo progetto DEMO applicare il file di migrazione. La migrazione crea profili, preferenze e quote nel public schema con RLS e permessi espliciti. Inviti e configurazioni sono nello schema non esposto `agenda_private`.
4. Nel SQL Editor inserire un invito ADMIN per l’email Google verificata dell’amministratore e uno USER per l’amico. Inserire i valori reali soltanto nella console, senza salvarli nei sorgenti. Il limite iniziale comprende due inviti in totale e un solo ADMIN.
5. In Authentication → Hooks attivare Before User Created e scegliere `public.agenda_before_user_created`. Il file `supabase/config.toml` descrive l’impostazione equivalente per Supabase locale.
6. In Authentication → URL Configuration impostare Site URL `http://localhost:3000` e Redirect URL `http://localhost:3000/auth/callback`.
7. Disabilitare i provider Email, Phone, accessi anonimi e collegamento manuale di identità. Configurare il solo provider Google. Gli accessi OAuth devono poter creare utenti, così il hook può applicare la lista degli inviti.
8. Da Project Settings → API Keys e Data API copiare URL progetto e chiave publishable in `.env.local` locale, ignorato da Git. Usare `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` come in `.env.example`. Le route di questa fase usano il client sul server. La chiave privilegiata non è necessaria.
9. Riavviare il server locale dopo la configurazione delle variabili.

## Google Auth Platform

1. Aprire [Google Cloud](https://console.cloud.google.com/projectcreate) e usare il progetto dedicato Agenda AI. Aprire Google Auth Platform dal menu del progetto.
2. Configurare il branding Agenda AI, l’indirizzo di assistenza e il contatto tecnico. Selezionare pubblico Esterno e modalità Testing.
3. L’intestatario verifica e accetta personalmente le norme Google richieste nella schermata finale.
4. In Pubblico aggiungere i due account Google tra gli utenti di test.
5. In Client creare un client Applicazione web per il login Supabase, con un nome distinguibile dal futuro client Calendar. Impostare origine autorizzata `http://localhost:3000`.
6. Nel client di login impostare il redirect indicato dal provider Google di Supabase, normalmente `https://<riferimento-progetto>.supabase.co/auth/v1/callback`.
7. Copiare Client ID e Client Secret direttamente nei campi del provider Google in Supabase. Le credenziali del provider di login sono conservate nel servizio Auth e non servono in `.env.local`.
8. Il login richiede soltanto `openid email profile`. Accedere dalla pagina `http://localhost:3000/accedi`.

Il consenso Calendar resta separato. Preparare in Google Cloud un secondo client web, con redirect `http://localhost:3000/api/google/calendar/callback`. Per la Fase 4 usare le variabili server `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET` e `GOOGLE_TOKEN_ENCRYPTION_KEY`, senza inserirle in chat o nei sorgenti. Gli scope previsti sono `openid`, `calendar.calendarlist.readonly`, `calendar.events` e `calendar.events.freebusy`. La relativa connessione, il callback, la cifratura dei token persistiti e le chiamate Calendar appartengono alla Fase 4.

## Autorizzazioni e sessioni

- Il callback Supabase riscatta il codice PKCE, verifica l’invito attraverso una funzione PostgreSQL e rilascia la sessione applicativa soltanto agli utenti ammessi. Gli errori esterni sono mostrati con messaggi generici in italiano.
- L’identità è legata a `auth.users.id` e all’identità Google verificata nel sistema Auth. Un’email da sola non consente di assumere il profilo. I metadati utente modificabili non assegnano ruoli.
- Il ruolo ADMIN deriva esclusivamente dall’invito configurato lato database. Il ruolo USER e il limite di due account sono imposti nel database. Le chiamate amministrative verificano nuovamente il ruolo attivo.
- L’amministratore vede soltanto metadati degli accessi e quote tramite RPC dedicate. Le preferenze restano accessibili esclusivamente al rispettivo utente.
- Cookie di sessione e PKCE sono HttpOnly, SameSite=Lax e Secure quando l’origine usa HTTPS. I token OAuth Google restituiti al riscatto vengono rimossi prima che il client Auth serializzi la sessione.
- Il client Supabase viene creato per richiesta. Il Proxy rinnova le sessioni delle pagine private. Ogni pagina e Server Action verifica nuovamente identità e autorizzazione.
- Le route private, di login e di autenticazione usano risposte non memorizzabili. Il service worker esclude questi percorsi. Lo schema privato non è esposto nelle API.
- Le mutazioni controllano l’origine e usano POST. Le preferenze sono validate nell’app e vincolate nel database. Lo stato active è letto a ogni accesso ai dati, anche quando il JWT è ancora valido.
- Il logout revoca la sessione corrente e cancella i cookie applicativi. Con un token di accesso già copiato, la validità residua dipende dai tempi di scadenza di Supabase. Per una revoca applicativa immediata disabilitare il profilo.

## Verifiche

`pnpm test` include l’esecuzione della migrazione in PostgreSQL locale tramite PGlite, con ruoli Auth e account fittizi. Verifica isolamento RLS, inviti, escalation di ruolo, persistenza delle preferenze, disabilitazione e limiti degli utenti. I test HTTP verificano gli ingressi dell’app senza credenziali esterne, inclusi redirect privati, origine delle mutazioni, logout e mancata configurazione.

Nella DEMO locale, con i servizi esterni configurati, sono riusciti il login Google dell’ADMIN, l’accesso all’area amministrativa, il salvataggio delle preferenze dopo una ricarica, il logout e il reindirizzamento da una route privata senza sessione. Il valore di prova delle preferenze è stato ripristinato. Sul database remoto è stata verificata l’attivazione di RLS per profili, preferenze e quote.

Quando sarà disponibile il secondo indirizzo Google, autorizzarlo da Amministrazione e aggiungerlo agli utenti di test di Google Auth Platform. Provare il suo login e l’isolamento fra i due account. Per il rifiuto reale serve un account Google distinto e privo di invito. I test automatici coprono già questi casi con identità fittizie.

Prima della DEMO online ripetere le verifiche sul bundle Cloudflare con sessioni e cookie reali, includendo rinnovo, header non memorizzabili e limite CPU del piano Free. Installazione della PWA e consenso Calendar vanno verificati sui dispositivi e negli ambienti previsti.

Fonti ufficiali. [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [Google con Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [Before User Created](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook), [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security), [scope Google Calendar](https://developers.google.com/workspace/calendar/api/auth).
