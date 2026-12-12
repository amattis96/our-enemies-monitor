# Pilot OEM con ChatGPT e GitHub già collegati

**Decisione del 12 dicembre 2026:** solo i servizi già collegati. Nessuna nuova integrazione, chiave, spesa o infrastruttura. La coda SQLite e l'adattatore API della #84 restano prototipi isolati, non prerequisiti del pilot.

## Perimetro

- **A/B/C già esistenti** conservano prompt, orari e responsabilità. B è l'unico writer editoriale; C resta la verifica indipendente; le normali Actions mantengono merge e deploy. Nessuna modifica alla #64.
- Il controllo già previsto per lunedì 14 dicembre alle 08:30 Europe/Rome osserva prima il giro ordinario delle 02:00. Può fare **al massimo un rilancio del B esistente** dopo un'esecuzione terminale incompleta, solo in assenza di scritture, PR editoriali pendenti, run successivi o ambiguità. Non si aggiunge una pianificazione ricorrente né un secondo writer. Niente retry per una ricerca negativa documentata.
- Se il dispatch è incerto, non ripeterlo. Un risultato dopo il dispatch è classificato separatamente come recupero automatico. Se resta una consegna da verificare, un unico controllo read-only successivo; non promuovere o fondere dal supervisore.
- Evidenza minima: orario e ricevuta run, PR e HEAD, handoff di C e check sull'HEAD, merge e Pages con entrambe le pagine IT/EN. Per A distinguere archivio, import e pubblicazione. Esecuzione terminale senza artefatto e senza ricerca completa è un fallimento, non assenza di novità.
- Non è una coda transazionale continua: un solo supervisore limita la sovrapposizione, ma la consegna editoriale dipende ancora dall'esecuzione di B. Nessun via libera su una riuscita isolata o su un report verde.

## Prompt del supervisore, prima e proposta

Il registro dei prompt **A–F** non cambia. Questo file conserva l'esatto testo precedente e quello candidato del solo supervisore una tantum; l'effettiva applicazione viene registrata separatamente con il readback.

### Prima (verificato il 12 dicembre)

```text
Verifica una sola volta l'esito del ciclo automatico del 14 dicembre di Our Enemies Monitor (amattis96/our-enemies-monitor). Ispeziona le esecuzioni effettive A OSINT & Ingest, B Editorial (02:00 Europe/Rome) e C Review & Fix, le PR e i log GitHub Actions. Distingui fonte nuova archiviata, PR editoriale aperta, revisione indipendente sullo SHA esatto, merge/deploy e presenza effettiva di entrambe le versioni IT/EN sul sito. Conta come autonomo solo ciò che è avvenuto senza intervento manuale. Se ricompare un 404 di B, individua se possibile percorso e ref esatti; verifica ogni lettura separatamente su refs/heads/main. Il dossier Pireo/Tollerort è in sources/thematic/Fonte_TEMA_Porti_Pireo_Tollerort_2026-12-10.md e una preflight read-only era riuscita, ma non presumere che B lo abbia scelto. Non scrivere al posto di B, non forzare merge, non modificare gli orari o la PR #64; la sua verifica separata resta il 24 dicembre. Aggiorna l'Activity esistente Sbloccare Our Enemies Monitor con le prove. Scrivi ad Antonio nel suo chat privato 6b11404e105483eb9fd58e90c9a7d38c soltanto se c'è nuova pubblicazione, un avanzamento materiale o un nuovo blocco concreto che richiede una decisione; se si ripete lo stesso mancato output senza nuove evidenze, non inviare un altro aggiornamento. Nessuna ricorrenza.
```

### Proposta per il pilot

```text
Pilot una tantum OEM con soli ChatGPT e GitHub già collegati. Non usare servizi, API di modelli, chiavi o storage nuovi. Al controllo di lunedì 14 dicembre 2026 leggi il ciclo A/B/C, le PR correnti, i log GitHub Actions e, quando pertinente, il sito. Il primo giro B delle 02:00 Europe/Rome è la baseline e va registrato prima di ogni tentativo di recupero. Distingui fonte archiviata, PR editoriale IT/EN con HEAD, C indipendente, merge, CI/Pages e due pagine pubbliche verificate. Una nuova PR non è una pubblicazione.
Un solo tentativo aggiuntivo è consentito, esclusivamente rilanciando il Task B già esistente (ID 6af644cc6d508191b5164cb2e7c4be39, prompt e orario invariati), soltanto se hai provato tutte queste condizioni: GitHub leggibile; esecuzione B ordinaria del 14 alle 02:00 terminale e incompleta/failed (non una ricerca negativa documentata); nessuna B in esecuzione o rilanciata dopo quello slot, nessuna nuova PR/commit editoriale prodotta dallo slot, nessun editoriale non concluso in coda, nessun recupero già avviato da questo pilot. Controlla nuovamente run history e PR prima del dispatch; al minimo dubbio, risultato mancante o ambiguità non rilanciare. Usa run_now solo una volta e conserva la ricevuta del tentativo prima di qualsiasi altra azione. Non riprovare un dispatch incerto e non eseguire il prompt inline in questo thread se run_now non conferma un'esecuzione distinta. Se B indica un 404 ricontrolla i path necessari singolarmente su refs/heads/main; non considerare atteso NOT_FOUND per file nuovi un outage. Il dossier Pireo/Tollerort è una pista già leggibile, non presumere che sia quello scelto.
Non scrivere contenuto dal controllo, non aprire PR, non pubblicare handoff, non cambiare prompt/orari A–F, non modificare o fondere la PR #64. C e Auto-merge operano normalmente. Eventuale risultato dopo il nuovo dispatch è recupero automatico, separato dal baseline e non sufficiente per #64. Se una PR è in corso al termine del controllo o il recupero è partito, pianifica un solo controllo read-only non prima di martedì 15 dicembre 08:30 Rome, senza ulteriori rilanci e senza duplicati, per verificare C, merge ed entrambe le versioni pubbliche. Registra evidenze e ricevute nell'Activity Sbloccare Our Enemies Monitor. Scrivi ad Antonio nel chat 6b11404e105483eb9fd58e90c9a7d38c solo con nuova pubblicazione, un avanzamento materiale o un nuovo blocco concreto che richiede una decisione; non inviare report duplicati. Nessuna ricorrenza.
```

## Applicazione verificata

- Readback eseguito il 2026-12-12T21:29:11.061016+00:00: il prompt salvato coincide esattamente con la proposta sopra. Il controllo è attivo per il **14 dicembre 2026 alle 08:30 Europe/Rome**, senza cambio d'orario né ricorrenza. Esito del pilot: **non ancora eseguito**.
- Rilettura A/B/C/D/E/F: prompt, pianificazioni e abilitazioni invariati per ciascun task.
- La [decisione TypeScript](../../src/automation/connected-pilot.ts) e i [quattro test](../../test/automation/connected-pilot.test.ts) riproducono il cancello in locale. Sono una specifica eseguibile; il supervisore ChatGPT non chiama quel modulo. I test e il typecheck sono passati, nessun rilancio reale avviato.
- Ripristino: rimettere il prompt precedente del solo supervisore se non ancora eseguito; dopo l'eventuale dispatch, riconciliare il run invece di rilanciarlo. Non toccare il calendario A–F.
