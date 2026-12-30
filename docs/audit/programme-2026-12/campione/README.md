# Verifica a campione di 60 eventi e stima del tasso di errore (G2C)

Audit cieco *source-first* su **60 eventi pubblici** di `data/events/`, eseguito il **30 dicembre 2026** nell'ambito del programma G2C.

File dati strutturato: [`sample.v1.json`](sample.v1.json).

> **Disciplina privacy (G2):** questo rapporto e il file [`sample.v1.json`](sample.v1.json) non contengono alcun nome proprio di persona fisica (verifica automatica a 0 occorrenze rispetto a tutte le entità `kind: "person"` e ai principali cognomi citati nelle fonti).

## 1. Disegno campionario (deterministico e riproducibile)

- **Seme registrato:** `OEM-G2C-2026-12-30`
- **Algoritmo di estrazione:** `SHA-256(seed + ":" + id)` ordinato in senso crescente (esadecimale).
- **Gruppo A — Eventi `ai_verified` (censimento integrale):** **n = 22** su 22 presenti al 30 dicembre 2026 (`EXT-036`–`EXT-082`, 100% della popolazione).
- **Gruppo B — Eventi storici pubblici `TL-*` `imported_unreviewed` (campione casuale):** **n = 38** su 147 (`25,9%` della popolazione `TL-*` pubblica). Restano fuori frame i 4 eventi `EXT-*` con stato `imported_unreviewed` e i 90 candidati `EXT-*` in stato `needs_review` non pubblicati.

I due gruppi hanno origine, struttura di citazione e stato editoriale eterogenei e sono riportati **esclusivamente in modo separato** (mai fusi in un unico tasso aggregato).

## 2. Risultati principali (intervalli di Wilson al 95% separati)

| Metrica | Gruppo A: `ai_verified` (n = 22 / 22) | Gruppo B: `TL-*` storici `imported_unreviewed` (n = 38 / 147) |
| --- | --- | --- |
| **Errori sostanziali (`critical` + `major`)** | 0/22 (0.0%) — IC 95% [0.0%, 14.9%] | 7/38 (18.4%) — IC 95% [9.2%, 33.4%] |
| **Fonti non verificabili dal record (solo codici interni `S00`–`S05`, 0 URL esterni)** | 0/22 (0.0%) — IC 95% [0.0%, 14.9%] | 27/38 (71.0%) — IC 95% [55.2%, 83.0%] |
| **Discrepanze minori (`minor`)** | 8/22 (36.4%) — IC 95% [19.7%, 57.0%] | 8/38 (21.1%) — IC 95% [11.1%, 36.4%] |
| **`evidence_level` assente (`null`)** | 0/22 (0.0%) — IC 95% [0.0%, 14.9%] | 38/38 (100.0%) — IC 95% [90.8%, 100.0%] |

> **Nota statistica:** nel Gruppo A il censimento copre il 100% degli eventi `ai_verified` correnti (22/22); l'intervallo di Wilson al 95% `[0,0%, 14,9%]` rappresenta il limite superiore di incertezza del processo generativo `ai_verified` dato un campione di 22 osservazioni con 0 errori sostanziali. Nel Gruppo B gli errori sostanziali si manifestano sia nei record con URL esterni (3/11, `27.3%`) sia nei record solo interni (4/27, `14.8%`).

## 3. Distribuzione per gravità e tipo di errore

### Per gravità (`severity`)

| Gravità | Gruppo A (`ai_verified`, n = 22) | Gruppo B (`TL-*` storici, n = 38) | Significato operativo |
| --- | ---: | ---: | --- |
| `critical` | 0 | 0 | Fatto falso, attribuzione inventata o grave errore giudiziario |
| `major` | 0 | 7 | Errore sostanziale (data pubblicazione/condotta, `date.end` fuorviante, stato procedurale superato, attribuzione non supportata, contraddizione interna) |
| `minor` | 8 | 8 | Omissione di dettaglio/caveat, granularità di citazione o formulazione minore a fatti centrali confermati |
| `unverifiable_source` | 0 | 23 | Nessuna contraddizione sostanziale emersa a riscontro esterno, ma il record cita solo dossier interni (`S00`–`S05`) senza URL esterni |
| `ok` | 14 | 0 | Verificato conforme alle fonti esterne riaperte senza discrepanze |
| **Totale** | **22** | **38** | |

### Per tipo primario (`primary_error_type`)

| Tipo primario | Gruppo A (n = 22) | Gruppo B (n = 38) |
| --- | ---: | ---: |
| `factual_error` | 0 | 2 |
| `date_precision_error` | 0 | 4 |
| `attribution_or_scope_overclaim` | 0 | 1 |
| `evidence_level_mismatch` | 0 | 0 |
| `translation_or_caveat_gap` | 8 | 8 |
| `source_missing_or_internal_only` | 0 | 23 |
| `source_unreachable` | 0 | 0 |
| `none` | 14 | 0 |

## 4. Dettaglio degli errori sostanziali (`major`, 7 casi nel Gruppo B)

| ID | Tipo | Fonti esterne | Sintesi del rilievo |
| --- | --- | --- | --- |
| `TL-0004` | `date_precision_error` | Sì (2) | Errore sostanziale di semantica temporale: date.end="2014-07-31" codifica la data dell'ampliamento settoriale (Decisione 2014/512/CFSP) come data di fine del regime sanzionatorio UE sulla Russia, che è invece tuttora vigente. Manca inoltre evidence_level (null) nonostante due atti primari della GUUE. |
| `TL-0031` | `attribution_or_scope_overclaim` | No (solo interne) | Sovrastima/imprecisione di attribuzione: la descrizione elenca «soggetti statunitensi, cinesi e del Golfo» tra i finanziatori dell'acquisizione, ma il deposito SEC Schedule 13D (maggio 2022, Emendamento 6) elenca investitori statunitensi, fondi sovrani/holding di Qatar e Arabia Saudita e un exchange globale di criptovalute, senza alcun co-investitore istituzionale o sovrano cinese nominato. Inoltre fonti solo interne (S00, S01) ed evidence_level null. |
| `TL-0069` | `factual_error` | No (solo interne) | Stato procedurale materialmente superato: la descrizione riporta «procedimento finlandese con problemi di giurisdizione» senza registrare né il rigetto di primo grado (ottobre 2025) né la sentenza unanime della Corte d'Appello di Helsinki del 27 agosto 2026 che ha ribaltato il rigetto, affermato la giurisdizione penale finlandese e rinviato il caso a giudizio. Inoltre fonte solo interna (S03) ed evidence_level null. |
| `TL-0081` | `date_precision_error` | No (solo interne) | Incoerenza sostanziale nel campo data: start="2025" (anno), end="2025-02" (mese) con precision="year". Inoltre fonti solo interne (S00, S01) ed evidence_level null. Cautela su assenza di mandato clandestino ed effetto elettorale ben formulata. |
| `TL-0111` | `date_precision_error` | Sì (1) | Errore sostanziale di datazione (Regola 4): date.start="2026-07-03" è la data di pubblicazione del Rapporto 194 di Citizen Lab (WEB-EXT-139, HTTP 200), mentre le compromissioni forensicamente accertate risalgono al 21 ottobre 2022 e al 6-7 marzo 2023; la separazione tra data della condotta e data di pubblicazione manca sia nel testo sia in known_issues. Omette inoltre il rilievo che non vi sono indicazioni di coinvolgimento governativo greco; evidence_level null. |
| `TL-0113` | `date_precision_error` | No (solo interne) | Errore sostanziale di datazione (non corretto): date.start="2026-06" riflette la pubblicazione del rapporto VIGINUM e non lo svolgimento delle elezioni municipali francesi (marzo 2026), difetto già segnalato in known_issues (date_reflects_publication) ma non corretto nel campo canonico. Inoltre fonti solo interne (S00, S01, S02, S05) ed evidence_level null. |
| `TL-0133` | `factual_error` | Sì (2) | Contraddizione interna tra campi e sotto-affermazioni non coperte dalle fonti citate: evidence_note afferma «giorno non specificato» contraddicendo date.start="2026-10-09" (precision: day) e la descrizione («Il 9 ottobre»); inoltre nessuna delle due URL citate (WEB-EXT-161, WEB-EXT-162, entrambe HTTP 200) contiene la scadenza della licenza transitoria («7 aprile 2027») né la reazione UE (entrambe vere su pagine distinte non collegate). Manca evidence_level. |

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
2. **Separazione tra errori sostanziali e carenza di citazioni esterne:** i 27 eventi del Gruppo B privi di URL esterni (`S00`–`S05`) sono classificati separatamente come `source_missing_or_internal_only` / `unverifiable_source` (salvo i 4 casi in cui è emerso un errore sostanziale autonomo: `TL-0031`, `TL-0069`, `TL-0081`, `TL-0113`), così da non confondere la non auto-verificabilità bibliografica con la falsità fattuale.
3. **Blocco anti-bot/WAF su richieste HTTP automatiche:** diverse fonti istituzionali e d'agenzia (es. Consiglio UE, Reuters, AP, EUR-Lex, portali governativi o riviste con filtro Anubis) restituiscono HTTP `401`/`403`/`406`/`202` o timeout a `curl`. In tutti i 22 eventi del Gruppo A e negli 11 eventi con URL esterni del Gruppo B le fonti sono state verificate direttamente (HTTP 200) o corroborate via ricerca su testi primari/stampa; nessun evento è risultato con tutte le fonti morte (`source_unreachable: 0`).
4. **Campo `evidence_level: null` negli eventi storici:** tutti i 38 eventi `TL-*` campionati hanno `evidence_level: null` (eredità dell'importazione storica). Questo difetto strutturale è tracciato come metrica separata (`38/38`) e non viene conteggiato come errore fattuale.
