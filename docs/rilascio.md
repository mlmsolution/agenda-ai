# Ambienti e rilascio

## Accessi necessari per le fasi di integrazione

| Servizio | Configurazione prevista |
| --- | --- |
| GitHub | Accedere nel browser o con GitHub CLI. Creare il repository privato `agenda-ai`. Il branch locale iniziale è `main`. Creare `develop` dopo il primo commit autorizzato |
| Supabase | Creare un progetto Free dedicato alla DEMO, applicare le migrazioni e configurare Google come provider, il hook per gli inviti e gli URL consentiti |
| Google Cloud | Creare un progetto dedicato, abilitare Google Calendar API, impostare Google Auth Platform su External/Testing e aggiungere i due utenti di test. Configurare un client web per Supabase Auth e uno separato per l'accesso Calendar |
| OpenAI API | Usare un progetto dedicato con chiave server a permessi minimi e verificare l'accesso ai due modelli, il piano API e le modalità di fatturazione |
| Hosting | Accedere al provider scelto dal browser. Collegare GitHub e predisporre un progetto DEMO isolato con URL HTTPS stabile e accessibile ai due tester |

Usare i dashboard dei servizi o il terminale per le autenticazioni e le variabili segrete. I file reali `.env*` sono esclusi da Git. Per le integrazioni locali usare `.env.local` e come riferimento `.env.example`.

## Redirect OAuth previsti

1. Per il login Google via Supabase, aggiungere al client web Google il callback del progetto Supabase indicato dal pannello del provider, normalmente `https://<progetto>.supabase.co/auth/v1/callback`.
2. In Supabase autorizzare il callback dell'app `http://localhost:3000/auth/callback` e il corrispondente URL HTTPS DEMO.
3. Per il consenso Calendar, registrare sul relativo client Google `http://localhost:3000/api/google/calendar/callback` e lo stesso percorso sull'host HTTPS DEMO. Gli URI devono coincidere esattamente.
4. Tenere separate le configurazioni, i client e i dati DEMO da quelli di un futuro ambiente di produzione.

Gli endpoint sono previsti per le fasi 3 e 4. I tester dovranno usare due account e calendari dedicati. In modalità Testing, prevedere il ricollegamento Calendar dopo la scadenza dei refresh token. Prima del lancio pubblico, verificare gli adempimenti Google per gli scope richiesti e i requisiti di informativa, conservazione e trattamento dei dati.

## Hosting DEMO

Cloudflare Workers Free è il candidato per una beta con finalità commerciale. Nei termini Self-Serve consultati manca un vincolo generale equivalente a Vercel Hobby. Prima di scegliere il provider verificare i termini applicabili all'account, la compatibilità Next.js con l'adattatore Cloudflare e i tempi CPU di OAuth, validazione audio e richieste ai servizi. Valutare OpenNext come primo adattatore per mantenere Next.js come build di riferimento. Usare CI Linux o WSL se emergono limitazioni su Windows. Vercel Pro resta un'opzione a pagamento previa autorizzazione.

Predisporre un sottodominio stabile del provider per la DEMO. Su GitHub usare `develop` come sorgente DEMO e riservare `main` al futuro rilascio manuale. Le regole di protezione dei branch per repository privati richiedono un piano GitHub idoneo. Con GitHub Free il flusso resta procedurale e i permessi di scrittura vanno limitati. Disabilitare le pubblicazioni automatiche prima di collegare il repository o configurare regole equivalenti che impediscano un deploy iniziale automatico. Per ogni commit e push, mostrare prima il riepilogo e attendere conferma. Per il primo deploy DEMO, richiedere l'approvazione dopo build e verifiche.

Fonti ufficiali. [Protezione dei branch su GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches), [adattatore OpenNext](https://opennext.js.org/cloudflare), [Cloudflare e Next.js](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/), [termini Cloudflare](https://www.cloudflare.com/terms/), [regole Vercel](https://vercel.com/docs/limits/fair-use-guidelines), [Google OAuth Testing](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview).

### Risultati della verifica locale della Fase 2

| Componente | Risultato |
| --- | --- |
| Next.js 16.4.6 | Build standard e build standalone riuscite. In una copia di prova su Windows, `nodeLinker: hoisted` ha evitato il blocco `EPERM` sui link simbolici durante il bundle OpenNext 1.20.16. Wrangler locale ha servito landing, demo, calendario, manifest e service worker. |
| Supabase e OAuth Google | Nella route Next.js eseguita in `workerd` via Wrangler 4.160.0, `@supabase/ssr` 0.12.7 e `@supabase/supabase-js` 2.119.0 hanno eseguito una query REST simulata e generato l’URL di autorizzazione Google con challenge PKCE S256 e cookie del verificatore. I servizi e le risposte erano fittizi. |
| Audio | La stessa route ha letto un upload multipart con WAV sintetici da 1 e 60 secondi, fino a 1.920.044 byte, e ha calcolato SHA-256. Il test non coinvolge microfono, analisi della durata o API di trascrizione. |

Per `/sw.js`, Cloudflare serve il file come risorsa statica. `public/_headers` replica le direttive di cache e MIME configurate in Next.js. Il test locale con Wrangler ha verificato `Cache-Control: no-store` e `X-Content-Type-Options: nosniff`. Ripetere il controllo sulla DEMO HTTPS.

Prima del primo deploy DEMO, ripetere il collaudo del bundle su Linux e verificare il flusso reale di callback e rinnovo OAuth con account di test. Misurare il consumo CPU nell’ambiente Workers Free, il cui limite è 10 ms per richiesta. Su Safari iPhone e Chrome Android rilevare i MIME effettivi con `MediaRecorder.isTypeSupported()` e verificare parsing, limiti di durata e invio al fornitore con clip di test.

Fonti ufficiali. [Limiti Workers Free](https://developers.cloudflare.com/workers/platform/limits/), [runtime e API Workers](https://developers.cloudflare.com/workers/runtime-apis/), [header degli asset](https://developers.cloudflare.com/workers/static-assets/headers/), [Supabase Auth con Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [specifiche MediaRecorder](https://w3c.github.io/mediacapture-record/).

## Verifiche dopo un futuro rilascio

- Aprire l'URL HTTPS e verificare manifest, service worker, installazione, schermate responsive e cache dei soli asset pubblici.
- Provare i due accessi autorizzati, il rifiuto di un terzo account, l'isolamento dei dati, il collegamento e la revoca Calendar.
- Su calendari di test, verificare consultazione, conflitti, tre alternative se disponibili, conferme, creazione, modifica, cancellazione e doppio invio.
- Provare microfono e trascrizione italiana su Safari iPhone e Chrome Android e desktop. Verificare la selezione vocale, la correzione della trascrizione e il fallback scritto.
- Provare quota e budget, controllare la dashboard admin, verificare che consultazione e calendario funzionino con l'IA sospesa.

Per la Fase 1 non ci sono file da trasferire manualmente. Per ogni rilascio futuro, riportare file sorgente e migrazioni da trasferire, variabili da configurare nel pannello del provider e verifiche da eseguire. Ogni trasferimento in produzione è a cura dell'utente.
