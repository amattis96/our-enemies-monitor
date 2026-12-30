# Verifica a campione di 60 eventi e stima del tasso di errore (G2C)

Audit cieco *source-first* su **60 eventi pubblici** di `data/events/`, eseguito il **30 dicembre 2026** nell'ambito del programma G2C.

File dati strutturato: [`sample.v1.json`](sample.v1.json).

> **Disciplina privacy (G2):** questo rapporto e il file [`sample.v1.json`](sample.v1.json) non contengono alcun nome proprio di persona fisica (verifica automatica a 0 occorrenze rispetto a tutte le entità `kind: "person"` e ai principali cognomi citati nelle fonti).

## 1. Disegno campionario (deterministico e riproducibile)

- **Seme registrato:** `OEM-G2C-2026-12-30`
- **Algoritmo di estrazione:** `SHA-256(seed + ":" + id)` ordinato in senso crescente (esadecimale).
- **Gruppo A — Eventi `ai_verified` (censimento integrale):** **n = 22** su 22 presenti al 30 dicembre 2026 (`EXT-036`–`EXT-082`, 100% della popolazione). Di questi, **14** hanno avuto almeno una fonte esterna letta direttamente (`HTTP 200`) e **8** sono stati riscontrati tramite ricerca su testi primari/stampa per blocchi anti-bot/WAF sul fetch automatico.
- **Gruppo B — Eventi storici pubblici `TL-*` `imported_unreviewed` (campione casuale):** **n = 38** su 147 (`25,9%` della popolazione `TL-*` pubblica). Restano fuori frame i 4 eventi `EXT-*` con stato `imported_unreviewed` e i 90 candidati `EXT-*` in stato `needs_review` non pubblicati.

I due gruppi hanno origine, struttura di citazione e stato editoriale eterogenei e sono riportati **esclusivamente in modo separato** (mai fusi in un unico tasso aggregato).

## 2. Risultati principali (intervalli di Wilson al 95% separati)

| Metrica | Gruppo A: `ai_verified` (n = 22 / 22) | Gruppo B: `TL-*` storici `imported_unreviewed` (n = 38 / 147) |
| --- | --- | --- |
| **Errori sostanziali (`critical` + `major`)** | 0/22 (0.0%) — IC 95% [0.0%, 14.9%] *(per 8/22 eventi le fonti sono state solo riscontrate con ricerca, non lette direttamente; sui 14 letti direttamente: **0/14 (0.0%) — IC 95% [0.0%, 21.5%]**)* | 2/38 (5.3%) — IC 95% [1.5%, 17.3%] |
| **Sensibilità — soli errori sul contenuto dei fatti (`factual_error` + `attribution_or_scope_overclaim`)** | 0/22 (0.0%) — IC 95% [0.0%, 14.9%] *(sui 14 letti direttamente: **0/14 (0.0%) — IC 95% [0.0%, 21.5%]**)* | 2/38 (5.3%) — IC 95% [1.5%, 17.3%] |
| **Fonti non verificabili dal record (solo codici interni `S00`–`S05`, 0 URL esterni)** | 0/22 (0.0%) — IC 95% [0.0%, 14.9%] | 27/38 (71.1%) — IC 95% [55.2%, 83.0%] |
| **Discrepanze minori (`minor`)** | 8/22 (36.4%) — IC 95% [19.7%, 57.0%] | 12/38 (31.6%) — IC 95% [19.1%, 47.5%] |
| **`evidence_level` assente (`null`)** | 0/22 (0.0%) — IC 95% [0.0%, 14.9%] | 38/38 (100.0%) — IC 95% [90.8%, 100.0%] |

> **Nota statistica:** nel Gruppo A il censimento copre il 100% degli eventi `ai_verified` correnti (22/22); l'intervallo di Wilson al 95% `[0.0%, 14.9%]` rappresenta il limite superiore di incertezza del processo generativo `ai_verified` su 22 osservazioni con 0 errori sostanziali. Poiché per 8 dei 22 eventi le URL istituzionali/d'agenzia bloccavano il fetch diretto e sono state solo riscontrate tramite ricerca, la stima prudenziale ristretta ai **14 eventi con lettura diretta (`HTTP 200`)** è `0/14 (0.0%)`, IC 95% `[0.0%, 21.5%]`. Nel Gruppo B i 2 errori sostanziali (`TL-0031`, `TL-0069`) riguardano entrambi il contenuto dei fatti e ricadono tra i record con sole fonti interne (`2/27`, `7.4%`, IC 95% `[2.1%, 23.4%]`), mentre tra gli 11 record con URL esterni non emergono errori sostanziali (`0/11`, `0.0%`, IC 95% `[0.0%, 25.9%]`).

## 3. Distribuzione per gravità e tipo di errore

### Per gravità (`severity`)

| Gravità | Gruppo A (`ai_verified`, n = 22) | Gruppo B (`TL-*` storici, n = 38) | Significato operativo |
| --- | ---: | ---: | --- |
| `critical` | 0 | 0 | Fatto falso, attribuzione inventata o grave errore giudiziario |
| `major` | 0 | 2 | Errore sostanziale sul contenuto dei fatti (attribuzione non supportata, stato procedurale materialmente superato) |
| `minor` | 8 | 12 | Omissione di dettaglio/caveat, incoerenza di formato/nota, difetto di datazione già segnalato in `known_issues` o granularità di citazione a fatti centrali confermati |
| `unverifiable_source` | 0 | 23 | Nessuna contraddizione sostanziale emersa a riscontro esterno, ma il record cita solo dossier interni (`S00`–`S05`) senza URL esterni |
| `ok` | 14 | 1 | Verificato conforme alle fonti esterne riaperte senza discrepanze |
| **Totale** | **22** | **38** | |

### Per tipo primario (`primary_error_type`)

| Tipo primario | Gruppo A (n = 22) | Gruppo B (n = 38) |
| --- | ---: | ---: |
| `factual_error` | 0 | 1 |
| `attribution_or_scope_overclaim` | 0 | 1 |
| `date_precision_error` | 0 | 2 |
| `evidence_level_mismatch` | 0 | 0 |
| `translation_or_caveat_gap` | 8 | 10 |
| `source_missing_or_internal_only` | 0 | 23 |
| `source_unreachable` | 0 | 0 |
| `none` | 14 | 1 |

## 4. Dettaglio degli errori sostanziali (`major`, 2 casi nel Gruppo B)

| ID | Tipo | Fonti esterne | Sintesi del rilievo |
| --- | --- | --- | --- |
| `TL-0031` | `attribution_or_scope_overclaim` | No (solo interne) | Sovrastima/imprecisione di attribuzione: la descrizione elenca «soggetti statunitensi, cinesi e del Golfo» tra i finanziatori dell'acquisizione, ma il deposito SEC Schedule 13D (maggio 2022, Emendamento 6) elenca investitori statunitensi, fondi sovrani/holding di Qatar e Arabia Saudita e un exchange globale di criptovalute, senza alcun co-investitore istituzionale o sovrano cinese nominato. Inoltre fonti solo interne (S00, S01) ed evidence_level null. |
| `TL-0069` | `factual_error` | No (solo interne) | Stato procedurale materialmente superato: la descrizione riporta «procedimento finlandese con problemi di giurisdizione» senza registrare né il rigetto di primo grado (ottobre 2025) né la sentenza unanime della Corte d'Appello di Helsinki del 27 agosto 2026 che ha ribaltato il rigetto, affermato la giurisdizione penale finlandese e rinviato il caso a giudizio. Inoltre fonte solo interna (S03) ed evidence_level null. |

### Casi storici esaminati e riclassificati non sostanziali (revisione di coerenza)

- **`TL-0004` (`ok` / `none`):** il titolo («Avvio e ampliamento del regime sanzionatorio UE sulla Russia») delimita proprio la finestra tra prima decisione (`2014-03-17`) e ampliamento settoriale (`2014-07-31`, Decisione 2014/512/CFSP), non la fine del regime; date e atti GUUE (`WEB-EXT-128`, `WEB-EXT-129`) confermati.
- **`TL-0081` (`minor` / `date_precision_error`):** incoerenza di formato tra `start="2025"`, `end="2025-02"` e `precision="year"`; fatti e cautele confermati.
- **`TL-0111` (`minor` / `translation_or_caveat_gap`):** titolo e record descrivono la pubblicazione del Rapporto 194 di Citizen Lab, avvenuta esattamente il `2026-07-03` (`WEB-EXT-139`); omissione minore nel testo delle date delle infezioni (21 ottobre 2022 e 6-7 marzo 2023) e dell'assenza di indicazioni di coinvolgimento governativo greco.
- **`TL-0113` (`minor` / `date_precision_error`):** `date.start="2026-06"` riflette la pubblicazione del rapporto VIGINUM rispetto alle municipali di marzo 2026, ma il difetto è già segnalato pubblicamente in `known_issues` (`date_reflects_publication`).
- **`TL-0133` (`minor` / `translation_or_caveat_gap`):** tutti i fatti riportati risultano veri; i difetti riguardano una `evidence_note` incoerente («giorno non specificato» rispetto a `2026-10-09`) e la mancata citazione delle pagine distinte che documentano scadenza della licenza transitoria e reazione UE.

## 5. Dettaglio delle discrepanze minori nel Gruppo A (`minor`, 8 casi)

| ID | Tipo | Sintesi del rilievo |
| --- | --- | --- |
| `EXT-042` | `translation_or_caveat_gap` | Fatti, data (2026-11-15), E1 sull'annuncio e separazione E2 sull'attribuzione confermati. Nota minore: i nomi dei tre valichi principali nella descrizione non compaiono nel comunicato primario WEB-EXT-075 (che parla genericamente di valichi stradali), bensì nel riscontro incrociato. |
| `EXT-045` | `translation_or_caveat_gap` | Confermate data (2026-11-16) e 113 designazioni (12 soggetti fisici e 101 entità) sotto PESC 2026/2575. Nota minore: l'elenco sources cita il comunicato del Consiglio e l'agenzia stampa ma non il collegamento diretto alla Gazzetta Ufficiale UE. |
| `EXT-048` | `translation_or_caveat_gap` | Confermata proposta legislativa della Commissione del 18 novembre 2026 fino a 45 mld EUR (non ancora approvata né erogata). Nota minore: sia il testo italiano sia quello inglese omettono «fino a» / «up to» davanti alla componente da 20 mld EUR per sostegno al bilancio (pur indicando il tetto su 45 mld e 25 mld). |
| `EXT-051` | `translation_or_caveat_gap` | Confermati caduta di tre oggetti il 20 novembre 2026 e indagini della procura di Lublino, con separazione dell'attribuzione E2 e cautela sulle classificazioni provvisorie. Nota minore: l'URL dell'aggiornamento del 22 novembre citato in review.notes non è registrato in sources; WEB-EXT-097 non risponde a curl diretto. |
| `EXT-057` | `translation_or_caveat_gap` | Confermati orientamento comune del Consiglio GAI del 3 dicembre 2026 e distinzione dall'adozione del 17 dicembre. Nota minore: la fonte primaria WEB-EXT-114 è bloccata a curl diretto e i riscontri WEB-EXT-115/116 riguardano principalmente l'accordo degli ambasciatori dell'11 dicembre. |
| `EXT-074` | `translation_or_caveat_gap` | Confermati l'annuncio del 23 dicembre 2026 di tre finestre di 48 ore e la dichiarazione dei sette leader europei del 24 dicembre; la correzione C-EXT del 29 dicembre ha rimosso opportunamente l'orario iniziale divergente. Nota minore: il titolo attribuisce l'annuncio a Kyiv mentre la dichiarazione europea richiama anche l'annuncio statunitense (nuance comunque esplicitata nelle note); tutte e 3 le URL risultano bloccate a curl diretto. |
| `EXT-081` | `translation_or_caveat_gap` | Confermati designazione DMA dell'8 dicembre 2026 per AWS e Azure, termine di 6 mesi e limiti su assenza di abuso/ottemperanza accertati. Nota minore: E1 poggia sul comunicato stampa della Commissione (WEB-EXT-227) anziché sul testo formale della decisione; WEB-EXT-228 risponde 403 a curl diretto. |
| `EXT-082` | `translation_or_caveat_gap` | Confermati presentazione del pacchetto DiversifyEU del 9 dicembre 2026 e natura di proposta non ancora legislazione vigente. Nota minore: cita il comunicato stampa IP/26/2720 e omette le modifiche al Mercato Unico e il Meccanismo di Solidarietà inclusi nel pacchetto. |

## 6. Metodologia e limiti

1. **Ordine cieco *source-first*:** sei raccoglitori indipendenti (`g2c-col-1`..`g2c-col-6`, 10 eventi ciascuno) hanno letto prima i soli codici fonte e riaperto le URL esterne, formulando un giudizio indipendente prima di confrontarlo con il record JSON. Un verificatore separato (`g2c-neon`) ha ispezionato tutti i casi controversi e aggiudicato in modo uniforme tipo e gravità.
2. **Separazione tra errori sostanziali e carenza di citazioni esterne:** i 27 eventi del Gruppo B privi di URL esterni (`S00`–`S05`) sono classificati separatamente come `source_missing_or_internal_only` / `unverifiable_source` (salvo i 2 casi in cui è emerso un errore sostanziale autonomo: `TL-0031`, `TL-0069`, e i 2 casi con `date_precision_error` minore: `TL-0081`, `TL-0113`), così da non confondere la non auto-verificabilità bibliografica con la falsità fattuale.
3. **Blocco anti-bot/WAF su richieste HTTP automatiche:** diverse fonti istituzionali e d'agenzia (es. Consiglio UE, Reuters, AP, EUR-Lex, portali governativi o riviste con filtro Anubis) restituiscono HTTP `401`/`403`/`406`/`202` o timeout a `curl`. Nel Gruppo A, **14/22** eventi sono stati verificati con lettura diretta (`HTTP 200`) e **8/22** solo tramite riscontro con ricerca su testi primari/stampa (tasso sui 14 letti direttamente riportato separatamente in §2); negli 11 eventi con URL esterni del Gruppo B la verifica è avvenuta per 10 con lettura diretta e per 1 (`TL-0016`) tramite ricerca. Nessun evento è risultato con tutte le fonti morte (`source_unreachable: 0`).
4. **Campo `evidence_level: null` negli eventi storici:** tutti i 38 eventi `TL-*` campionati hanno `evidence_level: null` (eredità dell'importazione storica). Questo difetto strutturale è tracciato come metrica separata (`38/38`) e non viene conteggiato come errore fattuale.
