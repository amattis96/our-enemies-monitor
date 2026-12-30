# Rapporto di idoneità dei metodi statistici (T1)

- **Data di valutazione:** 30 dicembre 2026
- **Revisione valutata (`HEAD`):** `eb40c096bb988ed24f975235f2f0d1f96f28c29d` (`eb40c09`)
- **Dataset valutato:** `oem_curated_corpus_without_observational_pilot` (`data/` + assenza di dataset `observational_pilot` PK-33)
- **Codice verificato:** `src/statistics/readiness-gate.ts`, `src/statistics/sequential.ts`, `src/statistics/spatial.ts`, `src/statistics/experimental.ts`, `src/statistics/observational-pilot.ts` (versione post-B1)
- **Allegato strutturato:** [`suitability-report.2026-12-30.json`](./suitability-report.2026-12-30.json)

## 1. Sintesi esecutiva e decisione

**Esito complessivo: `unsuitable` (inidoneo) per tutti e cinque i metodi valutati.**

Nessun metodo statistico (CUSUM, EWMA, scansione spaziale di Kulldorff, processi di Hawkes, stimatore di Aalen-Johansen) soddisfa il **Data Readiness Gate** (`src/statistics/readiness-gate.ts`) sul dataset reale del repository alla revisione `eb40c09`. **Nessun metodo viene attivato** (`methods_activated: []`) e nessuna calibrazione di CUSUM, EWMA o Hawkes viene eseguita in questa fase.

Ai sensi di [`DATA_READINESS_GATE.md`](./DATA_READINESS_GATE.md) e di `UnsuitabilityReportSchema` (`valid_closing_outcome: true`), un esito formale di inidoneità costituisce una chiusura valida dell'incarico T1 e del requisito D21 (Ondata 5 dell'analisi definitiva unificata del 29 dicembre 2026).

| Metodo | Identificatore nel cancello | Esito gate (`outcome`) | `activated` | `administrative_minimum_met` (`>= 12` mesi) | Criteri falliti (su 6) | Stato runner reale |
| --- | --- | --- | --- | --- | --- | --- |
| **CUSUM** | `pk34_cusum_ewma` | `unsuitable` | `false` | `false` (`0 < 12`) | Tutti e 6 (`completeness`, `denominator`, `volume`, `seasonality`, `stability`, `validability`) | `blocked` (backtest falsi allarmi: `non_evaluable`) |
| **EWMA** | `pk34_cusum_ewma` | `unsuitable` | `false` | `false` (`0 < 12`) | Tutti e 6 | `blocked` (backtest falsi allarmi: `non_evaluable`) |
| **Scansione spaziale (Kulldorff)** | `pk35_kulldorff_scan` | `unsuitable` | `false` | `false` (`0 < 12`) | Tutti e 6 | `blocked` (`clusters: []`) |
| **Processi di Hawkes** | `pk36_hawkes_process` | `unsuitable` | `false` | `false` (`0 < 12`) | Tutti e 6 | `blocked` (`causal_proof: false`) |
| **Aalen-Johansen (rischi competitivi)** | `pk36_aalen_johansen` | `unsuitable` | `false` | `false` (`0 < 12`) | Tutti e 6 | `blocked` (`cold_case_reopening_estimated: false`) |

*Nota sui rimanenti metodi nel registro `STATISTICAL_METHODS`:* anche `pk32_incident_campaign`, `pk34_poisson_nb_baseline`, `pk36_capture_recapture` e `pk36_cooccurrence_null` restano inattivi e bloccati dalle medesime lacune strutturali (assenza di serie osservative con denominatore e di coorti/elenchi indipendenti).

---

## 2. Stato reale del dataset valutato (`data/` a `eb40c09`)

Tutti i conteggi seguenti sono stati calcolati direttamente sui file JSON in `data/` e verificati con `pnpm validate` (0 errori, 24 avvisi).

### 2.1 Volumi del corpus editoriale

| Raccolta | Totale in `data/` | Note strutturali |
| --- | --: | --- |
| Eventi (`data/events/`) | **263** | 169 in timeline pubblica (147 baseline `TL-*` + 22 `EXT-*` `ai_verified`), 94 in attesa (`pending`), **0 con revisione umana** |
| Entità (`data/entities/`) | **220** | Include Stati, istituzioni, organizzazioni e persone |
| Relazioni (`data/relationships/`) | **479** | 291 partecipazioni ad eventi (`event_participation`), 188 dirette (`direct_relationships`) |
| Fonti (`data/sources/`) | **386** | 39 file incrementali in `sources/incremental/` (`Fonte_09` del 2026-11-11 fino a `Fonte_48` del 2026-12-29) |
| Ipotesi (`data/hypotheses/`) | **32** | Escluse dal grafo fattuale per regola |
| Dipendenze strategiche (`data/exposures/`) | **14** | Schede qualitative/statiche di esposizione, **non** denominatori longitudinali di incidenti |
| **Dataset pilota osservativo (`PK-33`)** | **0** | **Assente nel repository** (`observational_pilot_elapsed_months = 0`) |

### 2.2 Distribuzione temporale e bias di raccolta

- **Concentrazione nel 2026:** **167 eventi su 263 (63,5%)** cadono nel 2026 (75 su 169, pari al 44,4%, nella sola timeline pubblica). La serie mensile 2026 mostra che i conteggi riflettono l'intensità della raccolta editoriale e non la frequenza del fenomeno:
  - Tutti gli eventi (2026): gen `1`, feb `4`, mar `7`, apr `2`, mag `1`, giu `6`, lug `2`, ago `3`, set `11`, ott `25`, nov `45`, dic `59`.
  - Timeline pubblica (2026): gen `1`, feb `4`, mar `7`, apr `2`, mag `1`, giu `6`, lug `2`, ago `3`, set `9`, ott `18`, nov `11`, dic `10`.
- **Lacune mensili sul lungo periodo (2007-04 – 2026-12, 237 mesi):** solo 42 mesi presentano almeno un evento con data almeno mensile su tutto il corpus (41 sui pubblici), con **195 mesi vuoti (`missing_month_ratio = 0,8228`)** su tutto il corpus e **196 mesi vuoti (`0,8270`)** sui pubblici, ben oltre la soglia massima del cancello (`max_missing_period_ratio = 0,10`).
- **Precisione temporale eterogenea:**
  - Tutti gli eventi: `day` = **167**, `month` = **43**, `year` = **53**; timestamp sub-giornalieri = **0**.
  - Timeline pubblica: `day` = **75**, `month` = **41**, `year` = **53**.
- **Discontinuità e cambi di criterio:** passaggio dalla baseline curata retrospettivamente (`Fonte_06`, 2007–2026) all'acquisizione incrementale (novembre–dicembre 2026, sidecar schema `1.0` -> `1.1`, recuperi mirati dopo le lacune di dicembre).

### 2.3 Copertura geografica e domini pilota

- **Localizzazione degli eventi:** 151/263 eventi (57,4%) riportano almeno un codice Paese ISO in `places` (108/169 pubblici); **112/263 (42,6%) non hanno alcun codice in `places`**.
- **Coordinate e infrastrutture:** **0/263 eventi** dispongono di coordinate (`lat`/`lon`), `facility_id`, celle a griglia (`grid_10km`, `grid_50km`), `infrastructure_density` o `ordinary_activity`.
- **Vuoto geografico UE-27:** **10 Stati membri UE-27** hanno 0 eventi localizzati sull'intero corpus (`AT, BG, CY, GR, HR, HU, LU, MT, SI, SK`) e **12 Stati membri** hanno 0 eventi localizzati nella timeline pubblica (si aggiungono `DK, LV`).
- **Domini previsti dal pilota `observational-pilot.ts`:** `subsea_cable_baltic` e `gnss_interference_air` non hanno alcun dataset osservativo nel repository; nel corpus editoriale compaiono solo 2 occorrenze testuali legate a cavi sottomarini e 1 legata a interferenze GNSS/GPS, prive di denominatore di traffico marittimo o aeronautico.

### 2.4 Dati di coorte e tempi di attribuzione

- **0 eventi su 263** contengono campi strutturati per data di attribuzione (`attributed_at` / `attribution_date`), data di ritrattazione o esito non ostile (`retracted_at`), durata di follow-up (`time_days`) o criteri prospettici di inclusione in coorte (`cohort_definition`).

---

## 3. Soglie del Data Readiness Gate post-B1

In `src/statistics/readiness-gate.ts` (`DEFAULT_READINESS_THRESHOLDS` e `MIN_ADMINISTRATIVE_MONTHS`), il cancello richiede **congiuntamente** il minimo amministrativo di **12 mesi** e tutti e 6 i criteri statistici; le soglie non possono essere rese più permissive a runtime (`ReadinessThresholdsSchema`, `verifyReadinessGateDecision`):

| Requisito | Soglia vincolante nel codice | Valore attuale reale | Esito |
| --- | --- | --- | --- |
| Minimo amministrativo (`elapsed_months`) | `>= 12` mesi (`MIN_ADMINISTRATIVE_MONTHS`) | `0` mesi di raccolta osservativa PK-33 | **Fallito** |
| `completeness` | `missing_period_ratio <= 0,10` e `source_discontinuities <= 1` | `1,000` (nessuna serie osservativa; `0,8228` sul corpus 2007–2026), discontinuità `2` | **Fallito** |
| `denominator` | `denominator_present = true` e `denominator_coherent = true` | `present = false`, `coherent = false` | **Fallito** |
| `volume` | `usable_observations >= 30` | `0` osservazioni osservative utilizzabili | **Fallito** |
| `seasonality` | `observed_cycles >= 2` | `0` cicli stagionali completi | **Fallito** |
| `stability` | `collection_criteria_changes <= 0` | `2` cambi di criterio tra baseline e incrementale | **Fallito** |
| `validability` | `independent_test_period_available = true` e `independent_test_observations >= 12` | `available = false`, `test_observations = 0` | **Fallito** |

---

## 4. Valutazione dettagliata per singolo metodo

### 4.1 CUSUM (`pk34_cusum_ewma`, `src/statistics/sequential.ts`)

- **Dati richiesti:**
  - Serie temporale ordinata di `SequentialObservation` (`period`, `observed_count`, `denominator > 0`, `seasonality_factor > 0`, `coverage_ratio` in `(0, 1]`) proveniente da un dataset separato `observational_pilot` (PK-33) con eventi ordinari non ostili e criteri fissi.
  - Parametri di baseline (`poisson` o `negative_binomial`, `baseline_rate_per_unit`, `dispersion`), `target_arl0 >= 50`, `cusum_shift_multiplier > 1`, controllo esplicito dei test ripetuti (`alpha_spending_lan_demets`, `arl_conditioned_stopping`, `window_decorrelation`; Benjamini-Hochberg ingenuo vietato).
  - Decisione `ReadinessGateDecision` valida con `elapsed_months >= 12`, `usable_observations >= 30`, `observed_cycles >= 2`, `collection_criteria_changes = 0` e almeno 12 osservazioni in periodo di test indipendente.
- **Dati disponibili:**
  - **0 osservazioni** in `observational_pilot`.
  - Nel corpus editoriale `data/events/`: 263 eventi selezionati manualmente (169 pubblici), con 63,5% concentrato nel 2026, 82,3% di mesi vuoti dal 2007 al 2026, assenza di `coverage_ratio` e `seasonality_factor`.
- **Denominatore:**
  - **Richiesto:** unità di esposizione pubblica e coerente con il fenomeno (es. transiti navali nel Baltico per cavi sottomarini, operazioni di volo per interferenze GNSS) per ogni periodo.
  - **Disponibile:** **assente** (`denominator_present = false`, `denominator_coherent = false`). Le 14 schede in `data/exposures/` sono sintesi qualitative/statiche di dipendenza strategica, non denominatori temporali di esposizione agli incidenti.
- **Calibrazione misurata e limiti del codice (sezione 6 dell'analisi definitiva):**
  - La verifica sul codice reale (`runSequentialDetection`, 400 repliche) e la simulazione indipendente di Astra (10.000 repliche), con modello Poisson, obiettivo `ARL0 = 100`, `ewma_lambda = 0,2` e `cusum_shift_multiplier = 1,5`, mostrano una deriva prudenziale ma rilevante rispetto all'obiettivo dichiarato:

| Media per periodo | Obiettivo `ARL0` | Codice reale (400 repliche) | Simulazione Astra (10.000 repliche) | Ritardo aumento +50% | Ritardo raddoppio (+100%) |
| --: | --: | --: | --: | --: | --: |
| 1 | 100 | 116,5 ± 5,2 | 129,2 ± 1,2 | 17,0 periodi | 8,0 periodi |
| 5 | 100 | 567,1 ± 30,0 | 586,6 ± 5,8 | 8,3 periodi | 3,5 periodi |
| 10 | 100 | 757,3 ± 38,9 | 764,6 ± 7,5 | 5,6 periodi | 2,4 periodi |

  - Con periodi mensili e media 1 evento/mese, un aumento del 50% verrebbe segnalato dopo circa 17 mesi (~1,5 anni).
  - **Limiti strutturali del codice confermati in `src/statistics/sequential.ts`:** le tre opzioni di `multiple_testing_control` vengono registrate nell'output ma non modificano le soglie (`cusumThreshold = Math.log(target_arl0) * 1.15`); la verifica dei falsi allarmi (`backtestSequentialFalseAlarmRate`) dopo B1 restituisce correttamente `non_evaluable` in assenza di esecuzione o periodi di controllo, ma la calibrazione della soglia `h` resta approssimata e non va eseguita prima di disporre di una serie osservativa reale.
- **Decisione:** **`unsuitable`** (`activated: false`, `status: "blocked"`, `backtest_status: "non_evaluable"`). Nessuna attivazione e nessuna calibrazione.
- **Raccolta necessaria e durata:** avviare una serie osservativa separata PK-33 su almeno un dominio delimitato (es. `subsea_cable_baltic` o `gnss_interference_air`) con denominatore pubblico continuo, inclusione degli eventi ordinari non ostili, log di copertura e criteri invariati (`collection_criteria_changes = 0`). **Durata minima:** almeno **12 mesi** per il minimo amministrativo, ma **30–36 mesi reali** per coprire `>= 2` cicli stagionali completi (24 mesi) più una finestra di validazione out-of-sample indipendente (`>= 12` osservazioni mensili o periodi di controllo).

---

### 4.2 EWMA (`pk34_cusum_ewma`, `src/statistics/sequential.ts`)

- **Dati richiesti:**
  - Identici a CUSUM (condivide schema `SequentialDetectionInputSchema` e identificatore `pk34_cusum_ewma`), con parametro di smorzamento `ewma_lambda` in `(0, 1]` e controllo esplicito dei test ripetuti.
  - Serie osservativa continua senza salti di copertura non compensati: lo smorzamento esponenziale propaga nei periodi successivi qualsiasi variazione brusca dell'intensità di raccolta.
- **Dati disponibili:**
  - **0 osservazioni** in `observational_pilot`.
  - Sul corpus editoriale, il passaggio da 1–7 eventi/mese (gen–ago 2026) a 45–59 eventi/mese (nov–dic 2026) genererebbe esclusivamente artefatti di raccolta.
- **Denominatore:**
  - **Richiesto:** denominatore pubblico omogeneo per periodo + fattore di copertura e stagionalità.
  - **Disponibile:** **assente** (`denominator_present = false`, `denominator_coherent = false`).
- **Calibrazione misurata e limiti del codice (sezione 6 dell'analisi definitiva):**
  - Valgono le stesse misure di `ARL0` e ritardo di rilevamento riportate nella tabella in §4.1 (il test congiunto della sezione 6 ferma la serie al primo superamento di CUSUM o EWMA con `ewma_lambda = 0,2`).
  - **Limiti strutturali del codice confermati in `src/statistics/sequential.ts`:** il limite di controllo `ewmaControlLimit = Math.sqrt(2 * Math.log(target_arl0)) * Math.sqrt(lambda / (2 - lambda))` usa un'approssimazione gaussiana asintotica non calibrata per conteggi Poisson a bassa media, e `multiple_testing_control` non modifica `ewmaControlLimit`.
- **Decisione:** **`unsuitable`** (`activated: false`, `status: "blocked"`, `backtest_status: "non_evaluable"`). Nessuna attivazione e nessuna calibrazione.
- **Raccolta necessaria e durata:** medesima raccolta osservativa PK-33 descritta per CUSUM; **durata minima:** **12 mesi** amministrativi, **30–36 mesi reali** (24 mesi per due cicli stagionali + 6–12 mesi di validazione indipendente) con correzione preliminare della calibrazione per conteggi discreti e del controllo dei test ripetuti.

---

### 4.3 Scansione spaziale di Kulldorff (`pk35_kulldorff_scan`, `src/statistics/spatial.ts`)

- **Dati richiesti:**
  - Osservazioni spazio-temporali `SpatialCellObservation` con `cell_id`, `region_code`, `period`, `observed_incidents`, `infrastructure_density`, `ordinary_activity`, `geolocation_precision` (`exact_facility`, `grid_10km`, `grid_50km`, `subregion`, `country`).
  - Tasso di riferimento globale (`baseline_rate > 0`), soglia di soppressione pubblica (`min_cell_count_for_public`) e `ReadinessGateDecision` attiva per `pk35_kulldorff_scan` (`>= 12` mesi + 6 criteri).
- **Dati disponibili:**
  - **0 osservazioni spazio-temporali** con modello di esposizione.
  - Nel corpus `data/events/`: solo codici Paese ISO in `places` per 151/263 eventi (112 senza codice), **0 eventi con coordinate** o celle a griglia, **10 Stati UE-27** senza alcun evento localizzato sull'intero corpus (12 nella timeline pubblica).
- **Denominatore:**
  - **Richiesto:** modello di esposizione combinato per cella e periodo (`infrastructure_density + ordinary_activity`), necessario per separare i cluster di rischio reale dalla densità di infrastrutture o di traffico ordinario.
  - **Disponibile:** **assente** (`denominator_present = false`, `denominator_coherent = false`).
- **Calibrazione misurata e limiti del codice (sezione 6 dell'analisi definitiva):**
  - **Nessuna distribuzione nulla del massimo:** `runKulldorffSpaceTimeScan` calcola e ordina la Poisson LLR su celle già formate (`computeKulldorffPoissonLLR`), ma **non** esegue permutazioni Monte Carlo né stima la distribuzione nulla (es. Gumbel) del massimo LLR per calcolare p-value corretti per la molteplicità dei cilindri spazio-temporali.
  - **Sensibilità multi-risoluzione non eseguita:** dopo B1 il codice non afferma più falsamente «Sensitivity verified», ma registra esplicitamente in `sensitivity_note` che il confronto multi-risoluzione non è stato eseguito.
  - **Soppressione pubblica corretta da B1:** `guardPublicSpatialAggregation` distingue ora correttamente lo zero osservato (`0`) dal valore soppresso (`null`, `suppressed: true`), ma ciò non compensa l'assenza dei dati spazio-temporali di ingresso.
- **Decisione:** **`unsuitable`** (`activated: false`, `status: "blocked"`, `clusters: []`). Nessuna attivazione.
- **Raccolta necessaria e durata:** costruire una griglia spazio-temporale (es. `grid_50km` o `subregion` nel Baltico o nello spazio aereo europeo) con strati pubblici di `infrastructure_density` (es. tracciati cavi/nodi energetici pubblici) e `ordinary_activity` (es. densità AIS o traffico aereo EUROCONTROL), più classificazione sistematica degli incidenti e degli eventi non ostili; implementare test Monte Carlo / Gumbel del massimo LLR e verifica multi-risoluzione. **Durata minima:** **12 mesi** amministrativi, **24–36 mesi reali** di raccolta georiferita coerente per coprire 2 cicli stagionali e una finestra di validazione indipendente.

---

### 4.4 Processi di Hawkes (`pk36_hawkes_process`, `src/statistics/experimental.ts`)

- **Dati richiesti:**
  - Sequenza continua di timestamp ordinati (`event_times_days`) su una finestra osservativa ben definita `[0, T]` proveniente da una raccolta sistematica omogenea, priva di salti di copertura che simulino auto-eccitazione.
  - Stima congiunta di `(mu, alpha, beta)` con condizione di stabilità (`alpha / beta < 1`) e confronto rigoroso (AIC/BIC) contro baseline Poisson omogeneo e Poisson non omogeneo guidato da cause esterne comuni.
  - `ReadinessGateDecision` attiva per `pk36_hawkes_process` (`>= 12` mesi + 6 criteri).
- **Dati disponibili:**
  - **0 serie osservative** ad alta risoluzione temporale.
  - Nel corpus editoriale: 43 eventi hanno solo precisione mensile (`month`) e 53 solo annuale (`year`); i 167 eventi con data giornaliera (`day`, 75 pubblici) appartengono a categorie eterogenee, non hanno timestamp orari e sono concentrati nella fase di raccolta intensiva di fine 2026 (nov–dic 2026 = 104 eventi). Un processo di Hawkes stimato su questi tempi misurerebbe cluster di attività redazionale e ondate mediatiche, non auto-eccitazione operativa.
- **Denominatore:**
  - **Richiesto:** finestra osservativa esplicita `[0, T]` con intensità di fondo controllata per copertura e covariate esogene (cause esterne comuni, es. cicli elettorali o tensioni geopolitiche) così da non confondere un fattore comune esterno con auto-eccitazione.
  - **Disponibile:** **assente** (`denominator_present = false`, `denominator_coherent = false`).
- **Calibrazione misurata e limiti del codice (sezione 6 dell'analisi definitiva):**
  - **Troncamento della finestra osservativa:** in `evaluateHawkesProcess`, l'integrale dell'intensità è calcolato su `[0, tMax]` dove `tMax = times[times.length - 1]`. I mesi silenziosi successivi all'ultimo evento vengono quindi ignorati, distorcendo verso l'alto la stima di intensità e il confronto AIC.
  - **Baseline esterne non stimate dal modulo:** `homogeneous_poisson_aic` e `external_common_cause_aic` vengono passati dall'esterno come input numerici anziché stimati sullo stesso vettore di tempi; inoltre i parametri `mu`, `alpha`, `beta` non sono stimati via MLE nel modulo.
  - Invariante confermato: `causal_proof: false` (l'auto-eccitazione non costituisce mai prova causale).
- **Decisione:** **`unsuitable`** (`activated: false`, `status: "blocked"`). Nessuna attivazione e nessuna calibrazione.
- **Raccolta necessaria e durata:** raccolta sistematica di eventi di una singola classe omogenea con data/ora esatta dell'evento (non della pubblicazione), finestra di osservazione esplicita `[0, T]` inclusi i periodi silenziosi, registro delle covariate esogene e copertura costante; correzione di `experimental.ts` per integrare fino a `T` osservato e stimare internamente i modelli nulli. **Durata minima:** **12 mesi** amministrativi, **24–36 mesi reali** con volume sufficiente (`>= 30` eventi omogenei in training + `>= 12` in test indipendente) e `>= 2` cicli stagionali.

---

### 4.5 Stimatore di Aalen-Johansen (`pk36_aalen_johansen`, `src/statistics/experimental.ts`)

- **Dati richiesti:**
  - Coorte definita esplicitamente (`cohort_definition`) con tempo zero uniforme (`t = 0`, es. data di primo rilevamento dell'incidente in un perimetro fisso) e lista di soggetti (`CohortSubject`) ciascuno dotato di durata di follow-up `time_days >= 0` ed esito mutuamente esclusivo tra rischi competitivi: `attributed`, `retracted_or_non_hostile` oppure `censored` (censura amministrativa a fine finestra).
  - Divieto di usare Kaplan-Meier in presenza di rischi competitivi e divieto di stimare statisticamente la riapertura di cold case (`cold_case_reopening_estimated: false`).
  - `ReadinessGateDecision` attiva per `pk36_aalen_johansen` (`>= 12` mesi + 6 criteri).
- **Dati disponibili:**
  - **0 soggetti in coorte strutturata:** nessun record in `data/events/` registra `attributed_at`, `retracted_at`, data di chiusura non ostile o data di censura amministrativa separata dalla data dell'evento.
  - La maggior parte dei record in `data/events/` entra nel corpus **dopo** che l'attribuzione pubblica o la notizia mediatica è già avvenuta (bias di selezione retrospettiva e di troncamento a sinistra).
- **Denominatore:**
  - **Richiesto:** insieme a rischio (`at_risk`) completo e non selezionato a posteriori, composto da **tutti** gli incidenti idonei entrati nella coorte al tempo zero — inclusi quelli mai attribuiti (`censored`) e quelli chiusi come accidentali/non ostili o ritrattati (`retracted_or_non_hostile`).
  - **Disponibile:** **assente** (`denominator_present = false`, `denominator_coherent = false`).
- **Calibrazione misurata e limiti del codice (sezione 6 dell'analisi definitiva):**
  - Lo stimatore non-parametrico di Aalen-Johansen implementato in `computeAalenJohansenAttributionTiming` calcola correttamente la funzione di incidenza cumulativa (`cif_attributed`, `cif_retracted_or_non_hostile`) e rispetta gli invarianti (`estimator: "aalen_johansen_competing_risks"`, `cold_case_reopening_estimated: false`).
  - Il blocco è quindi **interamente legato ai dati e al disegno di raccolta**: senza una coorte prospettica con tempo zero e follow-up completo degli esiti competitivi (inclusi i casi negativi e censurati), la curva CIF sarebbe matematicamente priva di significato inferenziale.
- **Decisione:** **`unsuitable`** (`activated: false`, `status: "blocked"`). Nessuna attivazione.
- **Raccolta necessaria e durata:** istituire un registro prospettico di coorte su una classe di incidenti ben definita (es. guasti/danneggiamenti a cavi sottomarini o intrusioni segnalate da CERT nazionali), registrando al tempo zero ogni incidente prima di conoscerne l'esito e tracciando con date verificate le transizioni verso `attributed`, `retracted_or_non_hostile` o `censored` a date di censura amministrativa prefissate. **Durata minima:** **12 mesi** amministrativi per il cancello, **24–36 mesi reali** di follow-up prospettico per osservare un numero sufficiente di transizioni (`>= 30` casi in coorte di stima + `>= 12` in coorte di validazione indipendente) e coprire tempi di attribuzione istituzionale che spesso superano i 6–12 mesi.

---

## 5. Sintesi della raccolta necessaria prima di qualsiasi rivalutazione

| Metodo | Prerequisito di raccolta (dataset PK-33 / coorte) | Prerequisiti di codice prima della calibrazione | Minimo amministrativo | Orizzonte reale stimato per superare tutti e 6 i criteri |
| --- | --- | --- | --- | --- |
| **CUSUM** | Serie osservativa separata con denominatore pubblico, eventi ordinari non ostili, `coverage_ratio`, criteri fissi | Calibrazione ARL0 per conteggi Poisson/NB; `multiple_testing_control` applicato alle soglie | 12 mesi | **30–36 mesi** (24 mesi per 2 cicli stagionali + 6–12 mesi di validazione out-of-sample) |
| **EWMA** | Come CUSUM | Calibrazione discreta del limite di controllo `L` e controllo test ripetuti effettivo | 12 mesi | **30–36 mesi** |
| **Scansione spaziale (Kulldorff)** | Griglia spazio-temporale con `infrastructure_density`, `ordinary_activity` e geolocalizzazione omogenea | Distribuzione nulla Monte Carlo / Gumbel del massimo LLR + test di sensibilità multi-risoluzione | 12 mesi | **24–36 mesi** |
| **Hawkes** | Serie point-process omogenea con timestamp esatti, finestra `[0, T]` esplicita e covariate esogene | Integrale fino a `T` osservato (inclusi periodi silenziosi) + stima interna dei modelli nulli | 12 mesi | **24–36 mesi** |
| **Aalen-Johansen** | Coorte prospettica con tempo zero uniforme e date verificate per `attributed`, `retracted_or_non_hostile` e `censored` | Già conforme agli invarianti; aggiungere eventualmente bande di confidenza (Aalen/Greenwood) prima dell'uso | 12 mesi | **24–36 mesi** di follow-up prospettico |

## 6. Riproducibilità e limiti

- **Verifica automatica:** ogni decisione `ReadinessGateDecision` e il relativo `UnsuitabilityReport` sono stati generati eseguendo `evaluateReadinessGate` (post-B1) e i rispettivi runner (`runSequentialDetection`, `backtestSequentialFalseAlarmRate`, `runKulldorffSpaceTimeScan`, `evaluateHawkesProcess`, `computeAalenJohansenAttributionTiming`) sul repository alla revisione `eb40c096bb988ed24f975235f2f0d1f96f28c29d`, salvando l'output validato in [`suitability-report.2026-12-30.json`](./suitability-report.2026-12-30.json).
- **Nessuna attivazione:** `methods_activated` è vuoto (`[]`). Nessun file di `src/statistics/` o `data/` è stato modificato e nessuna soglia del cancello è stata attenuata.
- **Limiti del rapporto:** le stime di durata (24–36 mesi) dipendono dal tasso effettivo di occorrenza nel dominio pilota scelto e dal rispetto di `collection_criteria_changes = 0` durante l'intera finestra di raccolta.
