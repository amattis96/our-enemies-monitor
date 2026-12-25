# Automazione: istruzioni e colli di bottiglia

Analisi in sola lettura del 25 dicembre 2026. Dati da `gh pr list`, `gh run list` (ultime 1.000 esecuzioni, dal 20 dicembre) e dalla coda operativa. Analisi della sessione principale, non rivista da un secondo agente.

## Istruzioni

`AGENTS.md` pesa 50 KB. Con i documenti in `docs/automation/` e il registro dei task si arriva a 213 KB. Ogni agente che lo carica legge regole superate prima di quelle valide.

### Contraddizioni e parti superate

| Punto | Problema | Proposta |
|---|---|---|
| Task D | Dichiarato ritirato il 21 novembre, ma decine di righe gli assegnano ancora l'unione delle PR | Spostare le condizioni in `AUTO_MERGE.md`, riferite al workflow |
| Task A e B | La tabella e i paragrafi dicono che aprono PR; tre sezioni datate dicembre lo escludono | Riscrivere il paragrafo, togliere le sezioni datate |
| `--skip-pending` | Vietato nella regola generale, ammesso nella sezione quarantena per il solo workflow di staging | Una sola regola con la sua eccezione accanto |
| `ai_verified` | Definito come stato dei soli articoli, poi esteso agli eventi | Una definizione unica per articoli ed eventi |
| Percorsi dell'unione automatica | L'elenco dei branch cita `agent/publish-ART-*` ma non i branch evento descritti altrove | Elenco unico, generato dal codice di policy |
| "Supersedes" a catena | Sei sezioni di dicembre si correggono a vicenda: l'ordine di lettura decide la regola | Un solo testo vigente, lo storico in un registro delle modifiche |

### Struttura proposta

1. `AGENTS.md`, sotto 10 KB: scopo, dieci regole ferree, comandi essenziali, mappa delle cartelle, regola sulle persone, rinvii.
2. `docs/agents/data.md`: aggiungere e correggere dati, provenienza, traduzioni.
3. `docs/agents/site.md`: sito, design, SEO.
4. `docs/agents/publication.md`: gate M5, `ai_verified`, `reviewed`.
5. `docs/agents/tasks.md`: solo la configurazione vigente dei task.
6. `docs/automation/HISTORY.md`: eccezioni e decisioni datate, mai caricate dagli agenti.

## Colli di bottiglia

| Tipo di PR, dal 25 novembre | PR | Mediana fino all'unione | Massimo |
|---|---|---|---|
| Dati (`agent/ingest-*`) | 14 | meno di 6 minuti | 178,5 ore |
| Pubblicazione (`agent/publish-*`) | 12 | 7,1 ore | 12 ore |
| Articoli (`research/article-*`) | 7 | 0,2 ore | 36,6 ore |
| Fonti (`research/osint-*`) | 3 | 21,9 ore | 76 ore |

- **Il tempo si perde nella revisione, non nell'unione.** Dove serve il task C l'attesa è di ore o giorni; dove basta il codice è di minuti.
- **Handoff del task C** nelle ultime 200 PR, contando la prima parola di esito in ogni commento: 56 `READY_FOR_D`, 12 `PENDING_CHECKS`, 8 `BLOCKED_EVIDENCE`, 3 `BLOCKED_TECHNICAL`.
- **Le due anomalie dell'issue 101 sono una sola:** la PR della Fonte 27 (numero 120, aperta il 21 dicembre) è ferma oltre la soglia di 72 ore. La coda la conta due volte, come ordine del giorno e come PR.
- **Esecuzioni annullate:** 128 su 326 per la preparazione del lavoro. Probabile effetto della concorrenza fra eventi ravvicinati, da confermare nella configurazione.
- **Errori a grappolo:** le quattro corse fallite dell'unione automatica sono tutte del 22 dicembre fra le 16:39 e le 16:41 UTC. La PR 127 ha poi introdotto i nuovi tentativi per gli errori temporanei.
- **Il supervisore fallisce per segnalare:** delle 14 corse fallite, le due aperte si fermano nel passo che riporta anomalie attive. Rosso significa quindi "c'è un'anomalia" e non "il supervisore è rotto": i due casi andrebbero distinti.

## Passaggi con poco o nessun risultato conservato

- `docs/discovery/` contiene solo il README: nessuna voce salvata nella coda.
- `docs/runs/manifests/` contiene un solo manifest, del task C.
- Nessuna corsa del benchmark esterno (task F) in `docs/audit/ai-benchmarks/runs/`.

## Primi interventi

1. Decidere sulla PR 120: è la causa di entrambe le anomalie.
2. Ridurre `AGENTS.md` con la struttura proposta, in una PR del titolare.
3. Sospendere i task E e F finché non hanno un percorso che conservi i risultati.
4. Separare nel supervisore errore proprio e anomalia rilevata.
