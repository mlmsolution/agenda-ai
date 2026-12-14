# Modalità diretta

La modalità diretta usa Google Calendar come archivio degli appuntamenti. Il server verifica l’indirizzo Google autorizzato e usa un cookie di sessione cifrato e HttpOnly. La sessione scade entro un’ora e richiede un nuovo accesso. Non viene richiesto un token di rinnovo.

In `.env.local` imposta `AGENDA_MODE=direct` e `AGENDA_ALLOWED_EMAILS` con gli indirizzi invitati, separati da virgole. Conserva le credenziali server e il redirect del client OAuth Calendar già configurato. Dopo il riavvio, apri `/accedi` e concedi l’accesso a Google Calendar. Su smartphone usa l’URL HTTPS della DEMO e registra il suo callback nel client Google.

Scegli il calendario e premi **Parla**. Il riconoscimento vocale dipende dal browser e può usare il servizio remoto del browser. Agenda AI elabora il testo con regole in italiano. Con una voce italiana locale disponibile, legge il risultato e riapre l’ascolto fino a **Termina conversazione**. Creazione e spostamento vengono eseguiti direttamente quando i dati sono completi. Per cancellare legge la proposta e attende «Confermo» o il pulsante **Conferma operazione**. Un conflitto produce alternative da scegliere, anche dicendo «Va bene il secondo». Il campo di testo è disponibile nella sezione **Scrivi una richiesta**. Ogni scrittura usa i controlli Calendar.

Esempi: «Mostra gli appuntamenti di domani», «Fissa visita domani alle 16 per 30 minuti», «Sposta il dentista di domani alle 16 a venerdì alle 17», «Elimina la visita di domani». Usa orari in formato 24 ore per ridurre le ambiguità. Se l’evento non è univoco, indica titolo e ora. La modalità usa lunedì–venerdì, 09:00–18:00, pausa 13:00–14:00 e durata predefinita di 30 minuti. Il controllo dei duplicati di creazione usa un ID deterministico su Google Calendar. La modalità diretta non offre il registro persistente per il riutilizzo dello stesso ID su calendari diversi.

Per ripristinare Supabase, imposta `AGENDA_MODE=supabase`, riavvia e accedi di nuovo. I collegamenti Supabase e il registro dei consumi rimangono nel progetto DEMO. OpenAI si abilita separatamente con `OPENAI_PAID_ENABLED=true`, previo consenso e con il limite di spesa configurato.

Per il collaudo reale usa Agenda AI Test, senza invitati. Verifica l’accesso con un utente autorizzato, il rifiuto di un utente estraneo, la scadenza della sessione, la voce su Chrome Android e Safari iPhone, la conferma e il ritorno alla modalità Supabase.
