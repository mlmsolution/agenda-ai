# Piano tecnico della Beta 0.1

## Fasi e criteri di completamento

| Fase | Lavoro | Verifica |
| --- | --- | --- |
| 1. Base locale | Next.js App Router, TypeScript, Tailwind, lockfile, Git isolato e documentazione | Lint, tipi, build e smoke test HTTP su loopback |
| 2. Interfaccia | Landing con anteprima dichiarata, dashboard, calendario giorno/settimana/mese, assistente, impostazioni e area admin. Manifest, icone, service worker e temi chiaro/scuro | Responsive, navigazione da tastiera, installazione e cache limitata a risorse pubbliche |
| 3. Identità e dati | Supabase Auth, Postgres e migrazioni versionate. Profili, inviti, ruoli, preferenze, connessioni, quote, impostazioni e base per i piani futuri | Due utenti, account estraneo respinto, revoca, RLS e isolamento verificati con sessioni distinte |
| 4. Calendario | OAuth Calendar separato, CRUD, disponibilità e alternative reali | Test deterministici per fusi, ricorrenze, eventi di intera giornata, errori Google e duplicati |
| 5. Assistente | Registrazione, trascrizione correggibile, comando scritto, intenzioni strutturate, conversazione, scelta e sintesi vocale | Comandi italiani e date relative, errori microfono e selezione vocale di un'alternativa |
| 6. Consumi e admin | Registro consumi, riserva atomica del budget, limiti e sospensione IA. Inviti, stato utenti, quote, costi ed errori aggregati | Test concorrenti e blocco di quota e budget, con consultazione del calendario disponibile |
| 7. Preview online | GitHub privato, runtime host, URL stabile, variabili separate, OAuth e pubblicazione DEMO dopo approvazione | Build sull'host e smoke test HTTPS con credenziali DEMO |
| 8. Beta privata | Collaudo reale con due utenti e calendari dedicati | Checklist completa, Safari iPhone, Chrome Android e desktop, accesso negato al terzo account |

## Architettura

### Identità e accesso

- Supabase Auth gestisce Google OIDC e sessioni tramite `@supabase/supabase-js` e `@supabase/ssr`. Verificare server-side i claim, l'identità Google (issuer e subject) e lo stato del profilo per ogni operazione protetta. L'email Google verificata serve a riscattare l'invito una sola volta. Il profilo resta legato all'identità stabile.
- Limitare la creazione agli invitati con il hook Before User Created e verificare nuovamente l'invito durante il riscatto transazionale. Il bootstrap ADMIN usa un invito amministrativo configurato fuori dai sorgenti. RLS basata su `auth.uid()` e autorizzazioni attive. Le chiavi privilegiate e le procedure amministrative restano server-side.
- Mutazioni con validazione Zod, verifica dell'origine e protezioni CSRF per le sessioni a cookie. Percorso di cancellazione dell'account con revoca Google e cancellazione dei dati applicativi. Verificare i requisiti di conservazione prima del lancio.

### Calendar e conferme

- Consentire l'accesso Calendar solo su azione dell'utente, con Authorization Code, PKCE, state monouso, verifica dell'identità Google collegata e accesso offline. Usare `openid` per il controllo del subject, `calendar.calendarlist.readonly` per la selezione, `calendar.events` per leggere e modificare gli eventi sui calendari autorizzati e `calendar.events.freebusy` per verificare la disponibilità. Conservare i token con cifratura autenticata e chiave server separata. Gestire rinnovo, revoca, ricollegamento e scadenza dopo sette giorni in Google Testing per gli scope Calendar.
- Google Calendar è la fonte degli eventi. Usare Calendar REST con `fetch`. Per i conflitti, FreeBusy sui calendari selezionati e sul calendario di destinazione, con intervalli semiaperti, margine e fuso orario. Usare gli eventi espansi da Google per i dettagli e per escludere l'evento corrente durante uno spostamento. Per un calendario che fornisce solo disponibilità, usare gli intervalli opachi. In caso di errore parziale o disponibilità incerta, interrompere la conferma.
- Generare fino a tre proposte in ordine di vicinanza entro giorni e orari lavorativi, pausa pranzo, margini e periodo richiesto. Testare i passaggi all'ora legale di `Europe/Rome` con una libreria temporale compatibile con il runtime.
- Per ogni mutazione, associare la bozza all'utente e al calendario, richiedere conferma esplicita e ricontrollare disponibilità e permessi. Chiave idempotente persistita per operazione, ID Google stabile per inserimento e precondizioni ETag per modifica ed eliminazione. Gestire retry e risposte incerte cercando l'esito dell'operazione precedente. Il ricontrollo riduce il rischio di sovrapposizione con modifiche esterne, dato che lettura e scrittura Google sono chiamate separate.

### Voce, IA e protezioni

- `MediaRecorder` con verifica MIME sul dispositivo. Verificare i formati prodotti da Safari e Chromium contro gli input dell'API. Imporre sul server tipo, dimensione e durata effettiva di massimo 60 secondi. Validare con clip reali e verificare che il metodo di lettura della durata rientri nei limiti dell'host. Tenere l'audio solo per l'elaborazione.
- SDK `openai` sul server, `gpt-transcribe` per i file e `gpt-6-luna` con Responses API e Structured Outputs per le intenzioni. Dare al modello testo, data, fuso e il minimo contesto conversazionale. Risolvere le date relative con regole documentate e chiedere chiarimenti per ambiguità. L'IA propone un'intenzione validata e il backend gestisce disponibilità, alternative e mutazioni. Sintesi vocale del dispositivo in italiano con fallback testuale.
- Due account attivi e 100 comandi vocali al mese per persona. Limitare anche i comandi scritti, le richieste per utente e IP, il numero di chiamate contemporanee e i token. Usare una transazione Postgres per riservare quota e costo stimato prima di ciascuna chiamata, con riconciliazione per esito, errori e timeout. Tariffa versionata, tetto USD con margine, sospensione globale e registro con metadati di consumo. Escludere audio, testo dei comandi, titoli e token dai log.

## Dipendenze

- Base inizializzata con il generatore ufficiale. Next.js 16.4.6, React 19.3.1, Tailwind CSS 4.3.5, TypeScript 5.9 e Biome 2.6.6. Il preset ESLint del generatore richiedeva plugin con peer dependency ancora limitate a ESLint 9, indicato come fuori supporto dal registro. Biome esegue il lint locale.
- Introdurre le dipendenze di integrazione solo nelle rispettive fasi. Supabase JS e SSR, OpenAI SDK, Zod e una libreria per date e fusi. Confermare versioni, peer dependency, costo e compatibilità con l'host al momento dell'aggiunta.
- Usare Node test runner per lo smoke test. Aggiungere copertura per dominio, integrazioni simulate e Playwright per i flussi browser. Eseguire anche i test reali su account e dispositivi dedicati.

## Costi stimati al 10 novembre 2026

| Servizio | Stima per la beta |
| --- | --- |
| GitHub Free | 0 USD/mese per il repository privato |
| Supabase Free | 0 USD/mese, 500 MB di database e possibile pausa dopo una settimana d'inattività |
| Cloudflare Workers Free | 0 USD/mese entro quota, candidato da collaudare. 100.000 richieste/giorno e 10 ms CPU per richiesta |
| Vercel Pro | Da 20 USD/mese più eventuale utilizzo eccedente. Il piano Hobby è riservato all'uso personale non commerciale |
| Google Calendar API | Uso previsto entro le quote standard. Verificare limiti e fatturazione del progetto Google Cloud in fase di setup |
| OpenAI API | Circa 0,96 USD/mese per 200 trascrizioni da 60 secondi e 200 richieste da 1.500 token in ingresso e 256 in uscita. Stima a tariffa standard, prima di retry, altri comandi, imposte o eventuali supplementi |

Per la stima, `gpt-transcribe` costa 0,0045 USD/minuto e `gpt-6-luna` costa 0,10 USD per milione di token in ingresso e 0,50 USD in uscita. L'accesso ai modelli va verificato sul progetto API dedicato. Al cambio BCE del 10 novembre 2026, 5 EUR corrispondono a circa 5,61 USD. Impostazione proposta per la beta di 5,00 USD, con 0,50 USD riservati e soglia operativa di 4,50 USD.

Fonti ufficiali. [GitHub Free](https://docs.github.com/en/get-started/learning-about-github/githubs-plans), [Supabase](https://supabase.com/pricing), [Vercel Hobby](https://vercel.com/docs/limits/fair-use-guidelines), [Vercel Pro](https://vercel.com/docs/plans/pro-plan), [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/limits/), [quote Calendar](https://developers.google.com/workspace/calendar/api/guides/quota), [scope Calendar](https://developers.google.com/workspace/calendar/api/auth), [Google OAuth](https://developers.google.com/identity/protocols/oauth2), [trascrizione OpenAI](https://developers.openai.com/api/docs/models/gpt-transcribe), [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna), [cambio BCE](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-usd.en.html).
