# Fase 5 · Assistente

L’assistente privato riceve testo o audio e richiede di scegliere il calendario. È possibile selezionare altri calendari per controllare i conflitti. Il microfono usa Web Audio e AudioWorklet in un contesto sicuro. Produce in memoria WAV PCM mono a 16 kHz. Il server verifica struttura, dimensione e durata effettiva. Il limite è 60 secondi. L’utente avvia l’invio dell’audio con **Trascrivi**, può correggere il risultato e decide se inviare il comando. La preferenza **Risposta vocale in italiano** usa le voci locali esposte dal dispositivo. Se la voce non è disponibile, resta la risposta scritta.

Il modello restituisce un intento strutturato. Riceve il comando, la data corrente e, se disponibili, gli orari delle alternative. I dati degli appuntamenti recuperati da Google, le credenziali e i token non vengono inclusi nel prompt. Il backend verifica la proprietà dei calendari, risolve gli eventi da modificare tramite una corrispondenza univoca e riusa i controlli della Fase 4. Le proposte sono cifrate, legate all’account, con scadenza di dieci minuti. Solo la conferma esplicita della proposta autorizza una scrittura. Il backend ricontrolla la disponibilità prima di scrivere e rifiuta conferme ripetute.

## Attivazione DEMO

1. Applicare in DEMO la migrazione `20261111000200_assistant_usage.sql` dopo la Fase 4. Se è già stata applicata con SQL Editor, verificare tabella e funzioni senza rieseguire il file.
2. In `.env.local`, ignorato da Git, impostare `SUPABASE_SECRET_KEY` con la chiave server del progetto DEMO e `OPENAI_API_KEY` con una chiave del progetto OpenAI di test. La chiave Supabase permette scritture sul registro consumi e va mantenuta esclusivamente lato server. Nessuna chiave va trasmessa in chat.
3. Solo dopo l’autorizzazione all’uso del credito, impostare `OPENAI_PAID_ENABLED=true` e riavviare il server. Il valore predefinito è disattivato. `OPENAI_BUDGET_MICRO_USD=5000000` equivale a 5 USD complessivi. Impostare un valore più basso per un collaudo limitato.
4. Aprire **Assistente**, scegliere esclusivamente **Agenda AI Test**, registrare un comando fittizio, correggerlo se serve e inviarlo. Verificare conflitto, proposta, selezione vocale, conferma e inserimento. Rimuovere soltanto gli eventi creati dal collaudo. Ripetere la prova microfono su Chrome desktop, Android e Safari iPhone. Su dispositivi diversi dal server locale serve un ambiente DEMO HTTPS autorizzato.

## Costi e quote

Prezzi standard consultati l’11 novembre 2026. `gpt-transcribe` costa 0,0045 USD/min. `gpt-6-luna` costa 0,10 USD per milione di token in ingresso e 0,50 USD per milione in uscita. Con 1.000 token di input e 200 in output per interpretazione, 100 comandi da 20 secondi costano circa 0,17 USD e 1.000 circa 1,70 USD. Con 60 secondi per comando, rispettivamente circa 0,47 USD e 4,70 USD. Una risposta di chiarimento o una selezione vocale inviata come nuovo comando usa quota e credito propri. [Listino OpenAI](https://developers.openai.com/api/docs/pricing) · [Trascrizione file](https://developers.openai.com/api/docs/guides/speech-to-text) · [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna).

Ogni utente ha un massimo di 100 comandi per mese in Europe/Rome. Una trascrizione seguita dall’interpretazione dello stesso comando conta una volta. L’ID e la fase impediscono il doppio addebito applicativo per richieste ripetute. Il database serializza le prenotazioni per evitare che richieste concorrenti superino il budget complessivo stimato. Dopo la risposta riduce la prenotazione al costo stimato se dispone dei dati necessari. In caso di esito incerto mantiene la prenotazione. Il registro conserva ID, fase, orario e stima di costo. Per riconciliare gli addebiti effettivi usare il pannello OpenAI. L’app non scrive audio o trascrizioni su disco o nel database. OpenAI elabora i dati inviati secondo le impostazioni e le condizioni del progetto. [Controlli dei dati OpenAI](https://developers.openai.com/api/docs/guides/your-data).

## Prova microfono

1. Su Chrome desktop aprire [l’assistente locale](http://localhost:3000/agenda/assistente), accedere con l’account di test e scegliere **Agenda AI Test**. In **Impostazioni → Risposta vocale in italiano** attivare la lettura se si vuole provarla.
2. Premere **Registra** e concedere il permesso a Chrome. Se il prompt non compare, verificare il microfono nelle impostazioni del sito e controllare che Windows consenta l’accesso al microfono per le app desktop. Pronunciare un comando con dati fittizi, terminare e verificare la durata mostrata. Con OpenAI disattivato è possibile scartare l’audio e verificare la sola registrazione.
3. Con la DEMO abilitata e il budget di collaudo impostato a `100000` micro-USD, premere **Trascrivi**, controllare il testo e inviarlo. Usare un orario occupato da un evento fittizio, scegliere una proposta a voce e verificare che l’evento appaia su Google soltanto dopo **Conferma operazione**.
4. Su Chrome Android e Safari iPhone aprire l’URL HTTPS della DEMO quando sarà disponibile. Configurare per quell’origine i redirect Google e Supabase, poi accedere e ripetere i passaggi dal microfono. Usare un certificato riconosciuto dal dispositivo. `localhost` sul telefono punta al telefono.

## Rilascio manuale

Trasferire codice, asset AudioWorklet, configurazione e migrazione. Impostare i segreti nel runtime di destinazione. Dopo il rilascio verificare accesso e cache private, registrazione su HTTPS, quota, budget, conferma e collegamento Google. Verificare i limiti del runtime Cloudflare in DEMO prima di usarlo.
