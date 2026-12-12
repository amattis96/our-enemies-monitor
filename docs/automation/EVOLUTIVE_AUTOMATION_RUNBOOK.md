# Runbook di implementazione e registro dei cambi OEM

**Stato:** procedura di rollout, non attestazione di attivazione.
**Contratti:** [piano P0–P5](EVOLUTIVE_AUTOMATION_PLAN.md), [governance](../../AGENTS.md), [registro A–F](../CHATGPT_SCHEDULED_TASKS.md), [snapshot dei prompt](CHATGPT_TASK_PROMPTS.md), [integrazione](AUTO_MERGE.md), [esiti dei task](TASK_RUN_LOG.md).

## 1. Baseline e registro

Prima della prima modifica acquisire l'HEAD di `main`, la versione delle policy, le PR aperte con il relativo HEAD, l'ultimo cutoff di archivio effettivamente integrato, i sidecar pendenti (in ordine), il deploy pubblico e il roster live degli scrittori. Annotare in UTC quando e da dove ciascun dato è stato verificato. I documenti Git sono confronti storici, non la fonte dello stato live dello scheduler.

Aprire un record per ogni cambiamento verificabile, anche fuori da Git: codice, prompt, orario, stato del task, writer, soglia o decisione di rollout. Registrare preparazione, attivazione, verifica e rollback come eventi separati con lo stesso ID di correlazione. Non assegnare uno stato più alto senza la relativa prova:

| Stato | Prova minima |
| --- | --- |
| Proposto | Diff o testo candidato, motivazione, responsabile |
| In PR | URL e HEAD corrente |
| Integrato | SHA su `main` e check applicabili; nessuna presunzione di esecuzione |
| Shadow verificato | Run reale in modalità senza scritture, con riconciliazione e prova di zero effetti esterni |
| Pilot attivo | Writer/ruolo, ambito e controlli confermati; readback live; esiti non ancora sufficienti per il via libera |
| Live verificato | Readback live e criteri di accettazione applicabili dimostrati alla modalità in uso |
| Bloccato / ripristinato | Causa o decisione, ultima ricevuta, stato effettivo dopo l'intervento |

Una modifica a Git si collega a PR, commit e blob. Un prompt/orario modificato fuori da Git si collega alla versione osservata dello scheduler e a snapshot Git prima/dopo (commit/percorso o digest del testo esatto, precisando la normalizzazione). Distinguere **proposto** da **effettivo** nello snapshot e registrare `non verificato` se non si può rileggere il runtime. Mai pubblicare token, connessioni, payload grezzi, risposte holdout, evidenze riservate o dettagli dei record trattenuti. Per prove private lasciare riferimenti opachi o aggregati nella parte pubblica; chi è autorizzato può consultarle nel registro operativo privato.

## 2. Sequenza e prove

| Fase | Allegare al record di fase prima di chiuderla |
| --- | --- |
| P0, baseline | Versioni e mappa dei percorsi effettivi. Replay deterministico di preflight senza artefatto, 404 ambiguo, finestra senza fonte; nessun dato reale modificato. |
| P1, nucleo | Test offline del planner, lease/fence, timeout e ricevute, deduplica e cursor. Casi di retry, concorrenza, slot ritardati e cambio ora IANA Europe/Rome. Zero effetti GitHub. |
| P2, B/writer | Due file validati in un solo commit e PR di prova. Ricevuta verificata; doppia esecuzione non duplica. Assenza di credenziali nel worker e di esecuzione di codice PR nel writer. |
| P3, C/pubblico | Verdetto invalido al cambio HEAD, recupero dopo evento perso, niente handoff pronto su check incompleti; prove HTTP positive e negative, inclusi HTTP 200 con risultato vecchio o lingua mancante. |
| P4, A1/A2 | Cutoff avanza solo dopo merge di archivio, «nessuna novità» distinto da errore; ingest seriale oldest-first e verifiche su proiezioni pubbliche, senza pubblicare dettagli trattenuti. Confronto tecnico con #64, senza anticiparne il riesame o attivare doppi opener. |
| P5, shadow/cutover | Prove precedenti per la modalità effettiva, soglie/budget e alert, confronto con il runtime corrente e prova di ripristino. Esiti mancanti espliciti, anche se il codice è integrato. |

Per ogni riga: base/HEAD, test e risultati reali (incluso `non eseguito`), CI esatta, limiti, ricevute, decisione del maintainer se necessaria e passi di rollback. `pnpm check` e `pnpm data:diff` strict dove pertinente non sostituiscono le prove shadow o live. I cambi di control plane restano separati dal merge di contenuto; nessun bypass di branch protection, `check`, `evidence-diff` o gate editoriali. Non cambiare AGENTS o architettura per far apparire operativa una fase non attiva; aggiornare i documenti insieme al passaggio effettivo.

## 3. Cutover per lane

1. **Preflight:** annotare chi scrive realmente per A1, A2, B e C; individuare i relativi kill switch e l'unico opener di ingest. Verificare che budget, credenziali, storage privato e identità per gli handoff siano stati decisi dal maintainer; no credenziali nuove o spese finché non autorizzate. Configurare e verificare alert e monitoraggio senza trasformarli in writer. Preservare cadenze IANA e non cambiare F, E o D.
2. **Shadow:** eseguire il nuovo coordinatore senza permesso di scrittura, incluse PR/commenti GitHub e cutoff produttivi. Confrontare decisioni, slot attesi e ricevute; salvare il log separato e le divergenze, non contarle come pubblicazioni.
3. **Passaggio della singola lane:** disabilitare o rendere read-only il writer precedente; rileggere lo scheduler ed escludere scritture in volo. Riacquisire stato esterno (PR, HEAD, cutoff, staging e deploy), riconciliare gli effetti incerti e registrare il confine temporale e gli ID pendenti. Solo allora abilitare il nuovo writer limitato alla lane e verificare l'effetto con readback. Non riprogrammare gli stessi slot come nuovi job.
4. **Conferma:** correlare job, PR, HEAD, handoff, merge, CI/Pages e GET pubblico. Distinguere archivio, import con candidati, evento legittimamente pubblicabile, withheld atteso e articolo pubblicato IT/EN. Il via libera applica tutta la [matrice del piano](EVOLUTIVE_AUTOMATION_PLAN.md#6-matrice-di-accettazione-e-definizione-di-funziona), inclusi due editoriali programmati in cicli distinti, una nuova fonte archiviata/importata autonomamente e un recupero automatico in prova. Se manca un evento idoneo reale, usare fixture per il percorso positivo e annotare la verifica live ancora aperta. Aggiornare registro, snapshot prompt, architettura e responsabilità con lo stato effettivo.

## 4. Stop e rollback

Bloccare subito nuovi lease e scritture della lane su conflitto di writer, incompatibilità dei gate, rischio di pubblicazione indebita, duplicazione o budget superato. Sospendere la sola integrazione con `AUTOMERGE_ENABLED=false` se il problema la riguarda, secondo policy; non spegnere processi indipendenti senza motivo. Conservare coda, eventi, fence, outbox, PR valide e cutoff. Riconciliare scritture incerte e scadenze di lease prima di riprendere; revocare/sospendere le nuove credenziali se richiesto. Ripristinare il writer precedente soltanto dopo aver escluso qualsiasi writer nuovo o attivo in volo e verificato che il precedente riprenda da job/cutoff e ricevute corretti. Se il ripristino non è dimostrabile, lasciare la lane in pausa e registrare la causa. Nessun force push, cancellazione di PR valide, reset di cutoff o aggiramento dei gate.

## 5. Modello di record

Compilare un record per le modifiche correlate; per prompt e pianificazioni aggiungere una riga per ciascun task, anche se cambia solo testo, cron, timezone, abilitazione o soggetto che scrive. Per `non applicabile` indicare perché.

| Campo | Valore da compilare |
| --- | --- |
| ID / UTC / responsabile | ID cambiamento, timestamp osservato, fase e lane, owner operativo |
| Oggetto / stato / motivo | Che cosa cambia, stato verificato, motivo e confine |
| Codice e documenti | Repo, base, HEAD, inventario, PR, merge SHA, permalink dei documenti |
| Decisioni e controlli | Riferimento alla decisione del maintainer, gates, budget e identità; mai credenziali |
| Collaudo e ricevute | Comandi/check URL e SHA; run/job/PR, deploy, GET verificato o assenza attesa; esiti, limiti e prove mancate |
| Rollback e ripresa | Stop switch, writer prima/dopo, cutoff e riconciliazione, prova di readback, condizione e owner della ripresa |

| Task / ID | Prima, verificata | Proposta (non equivale a live) | Dopo, verificata | Ricevuta / ripristino |
| --- | --- | --- | --- | --- |
| … | UTC, versione, stato, orario/TZ, ruolo writer, snapshot del prompt | Nuova versione/diff, cadenza/TZ, stato e ruolo attesi | UTC del readback, configurazione effettiva, snapshot aggiornato | Link o prova autorizzata, esito e versione di ripristino |
