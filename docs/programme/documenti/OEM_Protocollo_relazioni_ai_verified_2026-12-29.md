# Protocollo `ai_verified` per le relazioni

29 dicembre 2026 · base `be15c2c` · destinatario: Astra · decisione 1 dell'analisi definitiva unificata

## Stato delle decisioni

| Corsia | Contenuto | Stato |
| --- | --- | --- |
| A | Relazioni fra Stati, istituzioni, organizzazioni, aziende e beni | Approvata dal titolare il 29 dicembre 2026 |
| B | Relazioni su persone | Regolata dal guard rail per le persone |
| C | Connessioni dedotte dal grafo o da un algoritmo | Mai pubbliche come relazione. Restano piste interne |

Il documento non è un parere legale. Le modifiche toccano il piano di controllo: ogni PR richiede l'approvazione del titolare.

## Regole comuni

Per le persone, in caso di differenza, prevale il guard rail. In particolare un'attività documentata da due origini indipendenti può essere pubblicata anche senza atto ufficiale, attribuita a chi la riporta.

1. Livello E1 o E2, `evidence_status` coerente, `primary_url` presente fra gli URL di una fonte citata.
2. Almeno una seconda fonte di editore diverso. Due testate dello stesso gruppo contano una volta.
3. Entità ed eventi collegati già pubblici.
4. `valid_from` obbligatorio.
5. Una PR per relazione, ramo `agent/publish-G-NNNN`, un solo file modificato. Cambiano solo lo stato di revisione e la nota.
6. Proposta e seconda verifica in due esecuzioni distinte.
7. Esclusi: responsabilità contestate, E3, E4, ipotesi, record con problemi noti o sospesi.
8. Etichetta "Verificato da IA" visibile sull'arco, nella scheda, negli export e in MCP.

Nota da aggiungere al record:

```text
AI-Relationship: Task C; lane=A|B; reviewed_head=<40 hex>; date=YYYY-MM-DD; primary=<ID fonte>; crosscheck=<ID fonte>; basis=<almeno 30 caratteri>; limits=<almeno 20 caratteri>
```

## Neutralità

Il titolare approva le regole, non i singoli casi. Nessuna relazione viene scelta, promossa o scartata a mano, se non per una rettifica documentata.

1. Stesse regole per ogni Paese, parte politica e attore.
2. Ordine di verifica stabilito dal sistema, con motivo registrato per ogni rifiuto.
3. Rapporto mensile di pubblicazioni e rifiuti per Paese, attore, lingua ed editore. Uno squilibrio apre una ricerca, non una correzione forzata.
4. Anche i modelli hanno distorsioni proprie, dovute a fonti, lingue e addestramento. Per questo la seconda verifica della corsia B usa un altro fornitore.

## Corsia A, pilota

| Gruppo | ID |
| --- | --- |
| Pronte | G-0466, G-0467, G-0469, G-0471, G-0472, G-0474, G-0475, G-0476, G-0477, G-0478, G-0479 |
| In attesa dell'entità NONAME057 | G-0468 |

G-0469, G-0477 e G-0479 sono E2: il testo deve nominare l'autorità che attribuisce.

## Corsia B, persone

Regole, ruoli, stati, controlli periodici, avvisi e prerequisiti sono in `OEM_Guard_rail_persone_2026-12-29.md`, che sostituisce la versione precedente di questa sezione. Codice di riferimento: `person-guard.patch`.

### Predicati proposti

| Atto | Predicato | Dicitura obbligatoria |
| --- | --- | --- |
| Incriminazione o rinvio a giudizio | `CHARGED_WITH` | "imputato, non condannato" |
| Condanna non definitiva | `CONVICTED_NOT_FINAL` | grado, data, "impugnabile" oppure "impugnata" |
| Condanna definitiva | `CONVICTED_FINAL` | data di definitività |
| Assoluzione, archiviazione, prescrizione, annullamento | `PROCEEDING_CLOSED` | esito esatto, con la stessa evidenza dell'accusa |
| Sanzione o designazione | `DESIGNATED_BY` | autorità, atto, data, eventuale revoca |

I nomi vanno raccordati alla tassonomia. L'autorità è sempre il soggetto dell'atto, la persona l'oggetto. L'identità richiede il nome e almeno un secondo elemento presente nell'atto.

### Primo gruppo

| ID | Contenuto | Da verificare prima |
| --- | --- | --- |
| G-0455, G-0456 | Condanne in primo grado del Tribunale di Helsinki, caso Fitburg, 5 novembre 2026 | Eventuale appello. Pubblicare prima EXT-019 e le entità |
| G-0452, G-0453, G-0454 | Imputati nell'atto del Dipartimento di Giustizia USA del 10 novembre 2026 | Stato attuale. Il testo dell'atto non è stato acquisito, solo il comunicato. Pubblicare prima EXT-017 e le entità |

EXT-017 ed EXT-019 rientrano nel gruppo EXT-001/034, oggi escluso dalla via automatica: serve una regola esplicita anche per gli eventi.

## Corsia C, connessioni dedotte

| Situazione | Trattamento |
| --- | --- |
| Una fonte afferma il legame fra due persone | Relazione possibile, attribuita alla fonte, con le regole della corsia B |
| Le due persone compaiono nello stesso evento | Si mostra l'evento, non un arco diretto |
| Il legame emerge solo da percorsi, ricorrenze o vicinanza | Pista interna, che genera una ricerca. Pubblica solo se una fonte la conferma |

## Modifiche tecniche

| Area | Intervento |
| --- | --- |
| `src/model/schemas.ts`, `schemas/` | `ai_verified` ammesso per relazioni ed entità; campi della corsia B |
| `src/pipeline/relationship-release.ts` (nuovo) | Idoneità e nota, sul modello di `event-release.ts` |
| `src/site/publication.ts` | Ammissione delle relazioni idonee; motivi di trattenuta distinti |
| `src/pipeline/validate.ts`, `diff.ts` | Transizione esatta, altri campi invariati |
| `.github/workflows/auto-merge.yml` | Ramo `agent/publish-G-*`, un file per PR |
| `src/site/format.ts`, bacheca, export, MCP | Etichetta e limiti sull'arco |
| `AGENTS.md`, `docs/automation/` | Protocollo e regola 7 aggiornati |

## Test di accettazione

1. Una relazione della corsia A idonea viene pubblicata in sito, export e MCP con la stessa etichetta.
2. Una relazione con una persona passata come corsia A viene respinta.
3. Un'entità dal nome di persona ma classificata come organizzazione viene fermata.
4. E3, E4, `valid_from` mancante, fonte unica o due testate dello stesso gruppo: respinte.
5. "Imputato" al posto di "indagato": bloccata.
6. Controllo scaduto su uno stato aperto: prima avviso, poi sospensione su tutte le superfici.
7. Assoluzione registrata: nessuna superficie mostra ancora solo l'accusa.
8. Un percorso del grafo non può generare una relazione pubblica.

## Ordine

1. Modifiche tecniche e test della corsia A.
2. Pilota di 11 relazioni, poi G-0468.
3. Campione di controllo sul pilota.
4. Passi da 1 a 7 del guard rail, parere legale, conferma del titolare, poi primo gruppo della corsia B.

## Riferimenti

- Cassazione, Sezioni Unite civili, 13200/2025: [scheda di Sistema Penale](https://www.sistemapenale.it/it/scheda/turchetti-la-cassazione-civile-a-sezioni-unite-in-tema-di-cronaca-giudiziaria-dare-dellimputato-allindagato-e-diffamatorio?out=print)
- Corte di giustizia UE, C-199/24, 9 luglio 2026: [comunicato 100/26](https://curia.europa.eu/site/upload/docs/application/pdf/2026-07/cp260100it.pdf)
- Garante privacy, [regole deontologiche per l'attività giornalistica](https://garanteprivacy.it/garante/doc.jsp?ID=9067692)
