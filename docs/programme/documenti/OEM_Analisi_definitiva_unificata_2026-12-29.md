# OEM, analisi definitiva unificata

29 dicembre 2026 · Anto · revisione `be15c2c` · documento modificabile: https://claude.ai/artifact/4peS75T8efqXUj4Bwnhv5X

## 1. Sintesi per decidere

**OEM acquisisce, controlla e pubblica bene, ma ciò che pubblica non entra nel grafo e i controlli del motore statistico si possono superare senza prove.** Sono i due problemi da risolvere prima di ogni nuova funzione.

Il giudizio unisce due analisi indipendenti del 29 dicembre 2026, una di Claude e una di Astra, sulla stessa revisione `be15c2c`. Le affermazioni decisive sono state rieseguite sul codice reale del repository.

**Che cosa funziona.** Livelli di prova E1-E5, provenienza, rettifiche, pubblicazione statica verificata, import di nuovo in movimento dopo i blocchi del 26 dicembre.

**Che cosa non funziona, in ordine di priorità.**

1. **Il sito descrive male alcuni stati.** Gli eventi verificati da IA compaiono come “non ancora rivisto” in una sezione e “Scheda evento rivista” in un’altra. La pagina delle esecuzioni mostra zero esecuzioni e zero mancanti.
2. **Due controlli accettano prove insufficienti.** Lo scenario finale PK-38 si chiude con dati sconosciuti, duplicati o anomalie aperte. Il cancello di idoneità statistica accetta anche un semplice `{activated: true}`.
3. **Il grafo pubblico è fermo alla baseline.** Nessuno dei 20 eventi pubblicati dopo la baseline è collegato a una relazione pubblica.
4. **Il motore non produce correlazioni.** Nessuna delle 479 relazioni ha un predicato canonico, quindi cinque generatori su sette restituiscono zero.
5. **La qualità delle verifiche IA non è misurata.** Nessun campione periodico e un solo registro di esecuzione archiviato.

**Sequenza consigliata.** Correzioni di verità e controlli, poi pilota sulle relazioni e misura della capacità, poi provenienza e storia, infine nuovi algoritmi e nuove viste.

## 2. Confronto fra le due analisi

Le due analisi concordano sulla diagnosi generale e si completano: Claude ha esaminato dati, sito e grafo canonico; Astra ha esaminato moduli statistici, code e cronologia delle automazioni.

### Punti confermati da entrambe

- La capacità di verifica è il collo di bottiglia, non l’acquisizione.
- La genealogia delle fonti è insufficiente per parlare di conferme indipendenti.
- Due esecuzioni dello stesso modello non equivalgono a due revisori.
- La selezione submodulare dei documenti è utile; PageRank globale, reti neurali sui grafi e punteggi di ostilità vanno esclusi.
- Da DVNS si riprendono metodi, senza copiare codice.
- L’architettura resta com’è: Git, JSON canonici, sito statico.

### Divergenze risolte

| Tema | Claude | Astra | Esito verificato |
| --- | --- | --- | --- |
| Eventi in attesa | 95 | 61 ordinari + 30 protetti = 91 | Entrambi corretti. Mancano al conteggio operativo EXT-001, 002, 003 e 004, importati a ottobre e non visibili in nessuna delle due code |
| Coda pubblicabile | 57 | 61 | 57. I 61 comprendono EXT-035, 038, 055 e 111, di livello E3 o E4, che il protocollo non può pubblicare |
| Eventi storici verificati | 146 | 146 contro 147 voci | TL-0147 è un metadato della ricerca, non un evento |
| Giorni scoperti | 19, 23 e 24 dicembre | 23 e 24 dicembre | Due lacune in allarme (23 e 24). Il 19 risulta `missing`, senza allarme |
| Prima priorità | Grafo ed etichette del sito | Audit statistico | Prima le etichette e i controlli PK-38 e idoneità, poi il grafo. La calibrazione statistica può attendere, perché nessun modulo è in uso |
| PK-38 | Non esaminato | Accetta scenari incompleti, prova isolata | Confermato sul codice reale, anche per ciascun difetto preso da solo |
| Comando `impact` | Presente nel codice | Da verificare | Funziona: per WEB-EXT-002 elenca 6 elementi dipendenti |
| Server MCP | Solo locale | Contratto da verificare | Esistono 12 strumenti in sola lettura; manca l’accesso pubblico via HTTP |

### Correzioni alle analisi di partenza

- **Claude** indicava il Data Readiness Gate come protezione sufficiente per i metodi statistici. La prova di Astra mostra che si può aggirare: va corretto prima di farvi affidamento.
- **Astra** segnalava le date non valide come difetto di PK-38. Il codice le respinge già, ma le classifica come dati futuri e non spiega l’errore.
- **Astra** misurava copertura e fragilità sui dossier S00-S05. Sono sintesi interne: il risultato vale come prova del metodo, non come conferma documentale.
- **Astra** non rilevava il blocco del grafo, le etichette errate e la pagina delle esecuzioni vuota.

## 3. Stato verificato

Alla revisione `be15c2c` (29 dicembre 2026, 18:37) il sito pubblica 167 eventi, 202 entità e 432 relazioni.

| Raccolta | In archivio | Pubblici | Trattenuti |
| --- | --: | --: | --: |
| Eventi | 262 | 167 | 95 |
| Entità | 220 | 202 | 18 |
| Relazioni | 479 | 432 | 47 |
| Fonti | 383 | 180 | 203 |
| Ipotesi | 32 | 22 | 10 |
| Dipendenze strategiche | 14 | 14 | 0 |

- **Eventi pubblici:** 147 voci della baseline e 20 eventi `ai_verified`. Nessun record dei dati ha una revisione umana registrata; fra gli articoli risultano rivisti da una persona solo ART-0001 e ART-0002. Sette eventi pubblici non hanno ancora il titolo in inglese.
- **Baseline:** l’audit IA del 25 dicembre ha confrontato 146 eventi: 106 confermati, 39 in parte, 1 contraddetto. Le correzioni sono successive, quindi la distribuzione non descrive lo stato attuale.
- **Qualità tecnica:** 0 errori di validazione e 24 avvisi. Test: 607 su 608; quello fallito dipende da variabili `GIT_*` dell’ambiente di prova e passa senza.
- **Pubblicazione:** 1.377 pagine HTML generate in 17 secondi. La coda dichiara la revisione `public_verified`.
- **Roadmap:** 6 voci completate, 33 in attesa di accettazione, 4 bloccate, 1 rinviata.
- **Attualità:** ricerca mirata al 28 dicembre, copertura sistematica ferma al 3 dicembre.
- **PR aperte rilevate:** #217 (ART-0016, bloccata per sovrapposizione con ART-0003) e #226 (Fonte\_48).

### Automazioni

Dati letti da Astra nella cronologia privata di ChatGPT, non riverificabili da Claude.

| Task | Slot giornalieri | Completati il 29 dicembre |
| --- | --: | --: |
| A, acquisizione | 5 | 5 |
| B, redazione | 4 | 4 |
| C, revisione | 7 | 6, slot delle 20:30 non ancora osservato |
| C-EXT, eventi | 4 | 4 |

Discovery e il vecchio task D risultano sospesi. Il benchmark IA è settimanale.

## 4. Dove si ferma il flusso

Il passaggio da evento a relazione è chiuso, quindi nuove fonti allungano la cronologia senza arricchire la rete.

*Diagram: Il flusso si ferma fra evento pubblico e relazione (dal fatto alla correlazione · 5 passaggi)*

Fonte · S47 · ultima importata\
Candidato · 115 · eventi importati · 95 in attesa\
Evento · 20 · pubblicati dopo · la baseline\
Relazione · 0 · pubbliche legate · ai 20 eventi\
Correlazione · 0 · da 5 generatori · su 7\
35 relazioni nuove, tutte trattenute\
manca una via di verifica automatica

Dodici relazioni trattenute hanno già i requisiti per un pilota: livello E1 o E2, URL primario, nessuna persona, eventi pubblici. Undici sono pubblicabili subito e collegherebbero 9 dei 20 eventi.

| Gruppo | ID |
| --- | --- |
| Pronte | G-0466, G-0467, G-0469, G-0471, G-0472, G-0474, G-0475, G-0476, G-0477, G-0478, G-0479 |
| In attesa di un’entità | G-0468, dipende da NONAME057 |

## 5. Registro dei difetti

Ventuno difetti, tutti riscontrati sulla revisione `be15c2c`. P0 va corretto prima di espandere il sistema, P1 subito dopo, P2 prima di attivare la funzione interessata.

### Verità di ciò che il sito mostra

| ID | P | Difetto e prova | Correzione | Chiuso quando |
| --- | --- | --- | --- | --- |
| D01 | P0 | La Sala situazione etichetta gli eventi `ai_verified` in due modi opposti, uno dei quali suggerisce una revisione avvenuta. `src/site/stix.ts`, `buildSituationRoom` | Etichetta unica “Verificato da IA” | Test sui tre stati di revisione |
| D02 | P0 | `/stato/` mostra 0 esecuzioni e 0 mancanti. Legge `docs/runs/`, i registri stanno in `docs/runs/manifests/`; nessun workflow li produce | Leggere la cartella giusta e collegare `runs:record` e `check:missed-runs` | Compaiono esecuzioni reali e giorni 23 e 24 |
| D03 | P0 | `/stato/` pubblica orari superati e un Task E attivo, che risulta sospeso | Cadenze generate da una sola fonte | Pagina uguale a `TASKS.md` |
| D04 | P1 | README con 183 eventi, 458 relazioni, 113 fonti e quattro task A-D | Conteggi generati in CI | La CI fallisce se divergono |

### Controlli che accettano troppo

| ID | P | Difetto e prova | Correzione | Chiuso quando |
| --- | --- | --- | --- | --- |
| D05 | P0 | PK-38 restituisce `package_closable: true` con un ID sconosciuto, un duplicato, un record ritirato o un’anomalia aperta | Confronto con le versioni ammesse, conteggio dei duplicati in ogni fase, blocco per anomalie gravi | I quattro casi, separati, vengono respinti |
| D06 | P0 | Il cancello di idoneità attiva un metodo con un solo mese di raccolta. Una decisione emessa per Hawkes abilita CUSUM; anche `{activated: true}` scritto a mano è accettato | Schema validato a runtime, decisione legata a metodo, dataset e revisione; minimo di 12 mesi applicato in un punto solo | Test incrociati respinti |
| D07 | P1 | Lo stato operativo non conta EXT-001/004 e include fra gli ordinari 4 eventi E3/E4 non pubblicabili | Categorie esaustive: pubblicabili, non idonei, protetti, storici | La somma coincide con i record in `data/` |
| D08 | P2 | `test/history.test.ts` dipende da variabili `GIT_*` esterne | Isolare l’ambiente nel test | Passa con e senza variabili |

### Grafo e motore

| ID | P | Difetto e prova | Correzione | Chiuso quando |
| --- | --- | --- | --- | --- |
| D09 | P0 | Nessuna relazione pubblica tocca i 20 eventi nuovi. Relazioni, entità e ipotesi non hanno un equivalente di `ai_verified` | Stato e protocollo per relazioni a basso rischio | Pilota di 12 relazioni concluso |
| D10 | P1 | 0 relazioni su 479 con predicato canonico. Sulle 188 dirette, 166 predicati diversi, 152 usati una volta | Estendere la tassonomia (bersaglio, tema, autorità emittente, luogo, sanzione), distinguere accusa formale e attribuzione, poi mappare | Almeno metà delle dirette mappata e verificata |
| D11 | P1 | `missing_links` suggerisce mandanti anche per simposi e incontri: 12 candidati su 20 fuorvianti nella simulazione del 25 dicembre | Limitarlo a sabotaggio, intrusione e manipolazione con attribuzione pubblica | Nuovo campione con quota utile dichiarata |
| D12 | P1 | `valid_from` su 32 relazioni, `valid_to` su nessuna | Date obbligatorie, o assenza motivata, per ogni nuova relazione | Copertura riportata in `/copertura/` |
| D13 | P1 | Il collegamento fra annuncio ed esito è a senso unico: EXT-061 (valichi estoni chiusi) cita EXT-042 (chiusura annunciata), ma non il contrario | Collegamento fra fasi dello stesso episodio | La scheda dell’annuncio rimanda all’esito |

### Fonti e verifica

| ID | P | Difetto e prova | Correzione | Chiuso quando |
| --- | --- | --- | --- | --- |
| D14 | P1 | 105 eventi storici citano solo dossier interni. Per 102 l’audit ha già trovato URL esterni: 86 confermati, 71 dei quali con atto ufficiale o giudiziario | Riportare gli URL nei record, senza cambiare lo stato di revisione | 102 eventi con almeno un URL esterno |
| D15 | P1 | Origine non determinata per 171 fonti pubbliche su 180 | Compilare genealogia e famiglie, partendo dai 20 eventi pubblicati | Origini distinte calcolabili per evento |
| D16 | P1 | L’indipendenza si basa su nome dell’editore e dominio diversi | Registro di gruppi editoriali e agenzie | Due testate dello stesso gruppo contano una volta |
| D17 | P1 | Nessuna fonte ha hash, copia o data di ultimo controllo | Ricevuta per fonte | Ogni nuova fonte ha la ricevuta |
| D18 | P1 | Proposta e verifica usano lo stesso fornitore; nessun campione di controllo | Campione mensile con un altro fornitore | Tasso d’errore pubblicato con intervallo |
| D19 | P1 | Lacune del 23 e 24 dicembre aperte; copertura sistematica ferma al 3 | Riconciliare i recuperi e rieseguire i residui | Ogni lacuna chiusa con ricevuta o limite |
| D20 | P1 | Il merge usa un token personale, `AUTOMERGE_TOKEN` | GitHub App dedicata (decisione D13 del piano) | Token revocato |
| D21 | P2 | Metodi sequenziali, spaziali e sperimentali non calibrati, vedi sezione 6 | Tenerli bloccati, calibrare prima dell’uso | Rapporto di idoneità per ciascun metodo |

## 6. Motore statistico

**Il rischio oggi è latente, non attivo.** I moduli di `src/statistics/` sono richiamati solo dai test: nessuna pagina, workflow o generatore li usa. PK-34, 35 e 36 sono bloccati. PK-38 attende invece l’accettazione, quindi il suo controllo va corretto per primo.

### Prove sul codice reale

| Prova | Risultato |
| --- | --- |
| PK-38 con ID sconosciuto, duplicato, ritiro e anomalia aperta | Accettato, `package_closable: true` |
| Ciascuno dei quattro difetti da solo | Accettato |
| Data non valida | Respinta, ma classificata come dato futuro |
| Idoneità dopo 1 mese con gli altri criteri soddisfatti | `activated: true`, `administrative_minimum_met: false` |
| CUSUM con decisione emessa per Hawkes | Eseguito |
| CUSUM con `{activated: true}` scritto a mano | Eseguito |
| Verifica dei falsi allarmi senza alcun periodo di controllo | Dichiarata nei limiti |

### Calibrazione di CUSUM ed EWMA

Con un obiettivo di un falso allarme ogni 100 periodi, il sistema ne produce molti meno del dichiarato quando i conteggi crescono. La funzione reale, su 400 repliche, conferma la simulazione indipendente di Astra su 10.000.

| Media per periodo | Obiettivo | Codice reale | Simulazione Astra |
| --: | --: | --: | --: |
| 1 | 100 | 116,5 ± 5,2 | 129,2 ± 1,2 |
| 5 | 100 | 567,1 ± 30,0 | 586,6 ± 5,8 |
| 10 | 100 | 757,3 ± 38,9 | 764,6 ± 7,5 |

Valori: periodi medi fino al primo falso allarme ± errore standard.

**Lettura corretta.** Lo scostamento va verso la prudenza: meno falsi allarmi, ma sensibilità inferiore a quella dichiarata. Il ritardo di rilevamento, che Astra lasciava da misurare, è questo:

| Media per periodo | Aumento del 50% | Raddoppio |
| --: | --: | --: |
| 1 | 17,0 periodi | 8,0 periodi |
| 5 | 8,3 periodi | 3,5 periodi |
| 10 | 5,6 periodi | 2,4 periodi |

Con periodi mensili e un evento al mese, un aumento del 50% verrebbe segnalato dopo circa un anno e mezzo.

### Altri rilievi confermati leggendo il codice

- **Tolleranza.** Il controllo ammette sempre fino al 5% di falsi allarmi, anche con un valore dichiarato dello 0,1%.
- **Controllo dei test ripetuti.** Le tre opzioni disponibili compaiono nel risultato ma non modificano le soglie.
- **Scansione spaziale.** Ordina celle già formate, senza distribuzione nulla del massimo. Dichiara “Sensitivity verified” senza confrontare risoluzioni.
- **Dati soppressi.** Una regione con pochi casi viene pubblicata come 0 incidenti: deve risultare soppressa, non zero.
- **Hawkes.** L’osservazione termina all’ultimo evento, quindi i mesi silenziosi finali non contano. I valori AIC di confronto arrivano dall’esterno.
- **Co-occorrenze.** Il valore atteso divide per il numero di casi, con uno scarto approssimato: serve un test esatto o a permutazioni.

### Ordine degli interventi

1. Correggere PK-38 e il cancello di idoneità (D05, D06).
2. Sostituire le note di validazione automatiche con ricevute reali.
3. Distinguere valore soppresso e zero osservato.
4. Calibrare i metodi solo quando esisterà una serie con denominatore. Un rapporto di inidoneità è un esito valido.

## 7. Lezioni da DVNS

**L’idea più utile è trattare gli atti come codice versionato: chi ha cambiato cosa, quando e con quale atto.** DVNS lo fa per le leggi italiane: 205.125 atti e 351.421 versioni ricostruite al 23 dicembre 2026.

Il confronto si basa sul codice di [DoveVannoINostriSoldi](https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi) (commit `ab8386c`), [magistra](https://github.com/Italian-Builders-Org/magistra) e [dvns-mcp-plugin](https://github.com/Italian-Builders-Org/dvns-mcp-plugin). Nessuna delle due analisi ha potuto aprire il sito pubblico.

**Differenza di fondo.** DVNS importa dataset ufficiali interi e può verificarne la completezza con i conteggi. OEM seleziona singoli fatti, quindi oggi non può farlo. OEM è invece più avanti su livelli di prova, ipotesi e relazioni.

| Metodo DVNS | Uso in OEM | Difetti coperti |
| --- | --- | --- |
| Versioni degli atti e confronto testuale | Storia delle sanzioni UE e delle singole affermazioni | D09, D12, D13 |
| Rinvii a norme abrogate | Riferimenti a società cessate, procedimenti chiusi, fonti rettificate | D13 |
| Gruppi editoriali: due testate dello stesso gruppo valgono una fonte | Registro di gruppi e agenzie | D16 |
| Ricevute con byte, righe e SHA-256 | Ricevuta per ogni fonte | D17 |
| Copertura della ricerca, compreso chi non è stato cercato | Registro del “cercato e non trovato” | D19 |
| Allarme unico finché un aggiornamento non riesce | Task, registri di esecuzione e motore | D02 |
| “Che cosa il dato non misura” e termini da evitare | Scheda fissa per ogni categoria di relazione | D10 |
| Concentrazione dei fornitori (HHI) e correzione dei campioni piccoli | Dipendenze strategiche | sezione 8 |
| MCP pubblico via HTTP | Accesso esterno agli stessi dati del sito | sezione 11 |

### Da non riprendere

- **Codice.** DVNS è AGPL-3.0 con termini aggiuntivi, OEM è MIT: i metodi vanno riscritti.
- **Classifiche.** DVNS pubblica un indice dei Comuni. In OEM una graduatoria di Paesi o attori verrebbe letta come misura di ostilità.
- **Applicazione dinamica.** Il sito statico costa meno e resta leggibile dalle macchine.

### Pilota: storia versionata delle sanzioni UE

1. Un solo regolamento, per esempio l’833/2014, limitato a entità e navi, senza persone.
2. Prova: l’atto nella Gazzetta ufficiale UE. Il testo consolidato [non ha valore legale](https://eur-lex.europa.eu/content/legis/avis_consolidation.html) e serve da controllo.
3. Acquisizione: metadati e relazioni fra atti da [Cellar](https://eur-lex.europa.eu/content/help/data-reuse/reuse-contents-eurlex-details.html), via SPARQL e API REST.
4. OpenSanctions solo come riscontro: per le aziende [serve una licenza](https://www.opensanctions.org/datasets/eu_journal_sanctions), condizione incompatibile con dati CC0.
5. Successo: ogni modifica genera un evento, almeno una relazione tipizzata e una data di inizio.

Limite: il pilota aumenta il peso degli atti istituzionali, già prevalenti. Va affiancato dalle indagini su sabotaggi, influenza e finanziamenti.

## 8. Algoritmi e teoremi

**I metodi strutturali funzionano già con i dati attuali; quelli statistici no, perché manca un denominatore.** Ogni risultato è un invito a verificare, mai una prova di coordinamento.

### Risultati ottenuti sui dati

| Metodo | Analisi | Risultato |
| --- | --- | --- |
| Analisi formale dei concetti | Claude | 13 ricorrenze con attore specifico, tema e almeno 3 eventi. La più lunga: GRU e sabotaggio, 4 eventi in 12 anni (TL-0007, TL-0017, TL-0064, EXT-041) |
| Ipergrafo eventi-attori | Claude | 678 coppie di eventi con un attore comune, 103 senza Stati e istituzioni. Su 135 coppie di attori co-presenti, 79 non hanno una relazione diretta |
| Ponti del grafo, archivio storico | Astra, riprodotto | 94 archi su 163, rimossi uno alla volta, separano almeno una coppia |
| Ponti del grafo, dati attuali | Claude | 95 su 152 relazioni pubbliche. Le più critiche: G-0066 (Iran e Russia, 936 coppie), G-0084 (742), G-0085 (642) |
| Massima copertura dei documenti | Astra, riprodotto | 3 dossier su 6 coprono 121 archi su 163, il massimo possibile |
| Coda di verifica submodulare | Claude | Sui primi 10 eventi copertura +36% rispetto all’ordine di arrivo, quasi nulla sui primi 20. Funzione di copertura illustrativa |
| Intervallo di Wilson | Claude | 5 errori su 77 nell’audit del 25 dicembre: 6,5%, intervallo 2,8-14,3% |
| Modello nullo a gradi fissi | Claude | 22 coppie di eventi con almeno due attori comuni contro circa 6 attese. Misura la selezione del corpus, non un coordinamento |

### Da adottare, in quest’ordine

1. **Campionamento con intervallo di Wilson.** Misura quanto sbagliano le verifiche IA. Con zero errori servono 60 casi per dichiarare un errore sotto il 5% al 95% di confidenza.
2. **Ponti e articolazioni (Tarjan).** Indicano quali relazioni ricontrollare per prime. Un ponte può dipendere solo da scarsa copertura.
3. **Analisi formale dei concetti.** Trova modus operandi ricorrenti. Richiede la tecnica usata per ogni evento (DISARM, ATT&CK, tassonomia interna).
4. **Ipergrafo.** Un evento con tre attori resta un legame a tre, senza creare coppie apparenti. I nodi generici vanno penalizzati con Adamic-Adar.
5. **Selezione submodulare e copertura di insiemi.** Sceglie documenti ed eventi da verificare. La garanzia teorica (almeno il 63% circa dell’ottimo) vale per costi uguali e limite sul numero di scelte. Serve una quota in ordine di arrivo, così nessun caso resta fermo.
6. **Concentrazione delle dipendenze.** HHI = somma dei quadrati delle quote; 1/HHI dà i fornitori equivalenti. Con quote 50, 20, 20 e 10%: HHI 0,34, cioè 2,9 fornitori. Vanno dichiarati gruppo economico, periodo e quota ignota.

### Quando ci saranno i dati

| Metodo | A cosa serve | Condizione |
| --- | --- | --- |
| Semianelli di provenienza e teorema di Menger | Quante origini indipendenti reggono una conclusione, che cosa cade se una è ritirata | Genealogia delle fonti (D15) |
| Rimozione per famiglia di fonti (jackknife) | Stabilità di una conclusione | Genealogia delle fonti (D15) |
| Algebra di Allen | Catene temporali coerenti | Date sulle relazioni (D12) |
| Argomentazione di Dung | Accuse, smentite e sentenze in conflitto | Affermazioni versionate, sezione 9 |
| Entropia di Shannon e divergenza di Jensen-Shannon | Varietà e cambiamento della copertura | Tassonomia stabile |
| Flusso massimo e taglio minimo | Alternative nelle filiere | Capacità confrontabili |
| Fisher esatto, permutazioni, Holm o Benjamini-Yekutieli | Associazioni oltre il caso | Popolazione e confronti definiti prima |
| CUSUM, EWMA, scansione spaziale, Hawkes, Aalen-Johansen | Cambiamenti, addensamenti, tempi | Serie osservativa e calibrazione, sezione 6 |
| Bayes e guadagno informativo | Ipotesi concorrenti, priorità di ricerca | Probabilità motivate; altrimenti matrice qualitativa |

Sui 353 nodi della baseline le coppie possibili sono 62.128: con test al 5% e nessun effetto reale si attendono circa 3.100 falsi positivi. Per questo i confronti vanno scelti prima.

### Da escludere

- PageRank globale o centralità come misura di importanza: premiano gli attori più citati.
- Reti neurali sui grafi: troppo pochi legami, risultato non spiegabile.
- Dempster-Shafer o Bayes con numeri inventati.
- Legge di Benford su ID, date e conteggi editoriali.
- Gruppi colorati pubblici, punteggi di ostilità, previsioni di attentati.

## 9. Evidenze, storia e lacune

**Ogni conclusione deve poter dire da quante origini distinte dipende e perché è cambiata.** Oggi OEM non può farlo in modo sistematico.

### Affermazioni versionate

Un fascicolo riunisce le fasi dello stesso episodio. Ogni affermazione conserva autore, soggetto, fonte, passaggio citato, limiti e cinque date distinte:

1. data del fatto
2. data di pubblicazione
3. data di acquisizione da parte di OEM
4. periodo di validità
5. data di revisione

Una smentita modifica ciò che è sostenibile oggi, senza cancellare che l’accusa fu formulata. Una data nota solo per anno resta tale. La vista “Cosa sapevamo allora?” deve valere anche per ricerca, grafi, export e articoli.

### Genealogia delle fonti

| Relazione | Regola |
| --- | --- |
| `DERIVED_FROM`, `QUOTES`, `REPUBLISHES`, `TRANSLATES` | Non aggiungono un’osservazione |
| `INDEPENDENTLY_OBSERVES` | Richiede base esplicita, data e perimetro |
| `CORROBORATES`, `CONTRADICTS` | Si riferiscono a una singola affermazione |
| `CORRECTS`, `RETRACTS` | Collegano versione precedente, nuova ed effetto |

Un’origine ignota non conta come indipendente. Vanno rilevati anche i cicli che riconducono a OEM. Primo passo: compilare la genealogia dei 20 eventi pubblicati.

### Propagazione delle rettifiche

1. Classificare la variazione: grafica, minore, sostanziale, ritiro.
2. Elencare i record dipendenti con `pnpm impact <fonte>`.
3. Valutare se restano prove sufficienti e applicare la risposta proporzionata.
4. Rigenerare pagine, ricerca, feed, export, grafo, traduzioni e MCP.
5. Archiviare decisione, tempi e prova che la vecchia versione non riappare.

Una pagina irraggiungibile non equivale a una ritrattazione.

### Frequenza di riesame proposta

| Affermazione | Giorni |
| --- | --- |
| Sanzioni vigenti | 7 |
| Procedimenti giudiziari aperti | 7-30 |
| Incarichi | 30 |
| Partecipazioni societarie | 90 |
| Ipotesi dormienti | 90-180, senza archiviazione per inattività |
| Capacità industriali | 180 |

### Misura delle lacune

Una matrice Paese, settore, periodo e lingua distingue sette stati: `observed_event`, `observed_zero`, `not_observed`, `insufficient_coverage`, `source_unavailable`, `inconclusive`, `not_applicable`. Lo zero osservato vale solo dopo una ricerca completa.

- **Vuoto geografico:** 10 Stati UE non hanno eventi localizzati: Austria, Bulgaria, Cipro, Croazia, Grecia, Lussemburgo, Malta, Slovacchia, Slovenia e Ungheria.
- **Vuoto temporale:** per il 23 e 24 dicembre va ricostruito il materiale già recuperato, poi rieseguiti solo i residui.
- **Squilibrio:** 166 eventi su 262 sono del 2026. Le frequenze descrivono la raccolta, non il fenomeno.

## 10. Autonomia, code e controllo dei verificatori

**Al ritmo attuale la coda non si svuota.** Dal 21 al 29 dicembre sono stati pubblicati 20 eventi, circa 2,2 al giorno, mentre il Task A può proporne fino a 3.

### Dimensionamento

| Ingressi al giorno | Uscite al giorno | 57 pubblicabili |
| --: | --: | --- |
| 0 | 2,2 | 26 giorni |
| 3 | 2,2 | cresce |
| 3 | 4 | 57 giorni |
| 3 | 6 | 19 giorni |
| 3 | 9 | 10 giorni |

La stima è lineare e presuppone che tutti i 57 siano idonei. Per portare i 61 ordinari sotto 10 in due settimane servono circa 3,7 uscite nette al giorno. Quattro di quei 61 non possono uscire con il protocollo attuale.

### Come aumentare la capacità senza ridurre il rigore

1. **Misurare per 14 giorni** come ogni slot viene usato: proposta, seconda verifica, attesa, correzione, nessun lavoro.
2. **Condividere il recupero dei documenti** fra eventi con le stesse fonti, lasciando distinte le decisioni.
3. **Legare la produzione alla verifica:** il Task A rallenta quando la coda supera una soglia.
4. **Filtrare per rilevanza** prima dell’acquisizione: quale interferenza, dipendenza o risposta europea documenta l’evento? EXT-075, sui punti di riscaldamento a Kyiv, è un caso marginale.
5. **Far crescere la priorità con l’età** e controllare i casi mai selezionati.

### Affidabilità dei verificatori

Due controlli valgono due solo se gli errori sono indipendenti: `n_eff = n / (1 + (n - 1) × ρ)`. Con correlazione 0,5 due verifiche ne valgono 1,33. Uno studio su oltre 350 modelli rileva [errori più simili fra modelli della stessa azienda](https://icml.cc/virtual/2025/poster/44225).

- **Campione mensile:** 60 record riaperti da un modello di un altro fornitore, che riceve domanda e fonti prima della conclusione precedente.
- **Insieme di riferimento:** casi con esito noto, fra cui stessa agenzia ripresa da due giornali, accusa seguita da assoluzione, omonimia, documento futuro, traduzione che rafforza l’accusa.
- **Misure:** falsi positivi e negativi, citazioni e date corrette, astensioni giustificate, costo per decisione valida.
- **Etichette:** verifica IA e revisione umana restano sempre distinte.

### Indicatori di autonomia

| Indicatore | Definizione |
| --- | --- |
| Capacità netta | Uscite definitive meno ingressi e rientri, su 7 e 30 giorni |
| Età della coda | Mediana, 95° percentile e massimo dalla prima idoneità |
| Autonomia | Cicli chiusi senza recuperi manuali sul totale idoneo |
| Qualità | Errori confermati nel campione, per gravità |
| Attualità | Ricerca mirata, copertura sistematica e ultimo fatto, separati |

Un blocco corretto o un’assenza documentata di novità non sono insuccessi.

## 11. Portale, dati aperti e MCP

**Prima i contenuti, poi nuove pagine.** Il Laboratorio ha già sezioni vuote: la pagina dei cold case non contiene alcun caso.

### Evoluzioni utili

| Funzione | Che cosa aggiunge | Prerequisito |
| --- | --- | --- |
| Home per domande | Da chi dipende l’Europa? Che cosa è cambiato in 30 giorni? Quali attribuzioni sono state rettificate? | D01-D04 |
| Fascicolo | Cronologia, ruoli, prove favorevoli e contrarie, stato giudiziario, questioni aperte | D13, sezione 9 |
| Schede Paese | Eventi, dipendenze e livello di copertura | Matrice delle lacune |
| Registro pubblico delle rettifiche | Errore di OEM, aggiornamento esterno o cambio di metodo, con tempi | Sezione 9 |
| Dipendenze con denominatore | Concentrazione, sostituti, scorte, quota ignota | Serie quantitativa |
| Simulatore di forniture | Scenari condizionali, senza probabilità arbitrarie | Dipendenze con denominatore |

### Dati quantitativi

Primo esperimento: una sola serie merceologica, pochi Paesi, più periodi. Fonti candidate: Eurostat e UN Comtrade per gli scambi, TED e ANAC per gli appalti, EUR-Lex per gli atti, GLEIF per le identità, ENTSO-E ed ENTSOG per l’energia, SIPRI per la spesa militare. Licenze e accessi vanno verificati prima dell’uso.

Vanno distinti flusso e consistenza, capacità nominale ed effettiva, annuncio e attuazione, valore misurato e stimato. Sette schede di dipendenza su 14 non indicano il periodo di riferimento.

### Server MCP

Esistono 12 strumenti in sola lettura, collegati alla stessa proiezione pubblica del sito: `search_records`, `get_entity`, `get_event`, `get_case`, `get_relations`, `get_evidence`, `find_paths`, `get_timeline`, `get_changes`, `get_methodology`, `get_open_questions`, `get_coverage`.

Prima di aprire l’accesso via HTTP servono tre verifiche:

1. la stessa domanda su sito, export e MCP restituisce gli stessi ID
2. conteggi e suggerimenti non rivelano record trattenuti
3. ogni risposta porta revisione, fonti e limiti

Restano da valutare due strumenti nuovi: controprove e confronto fra due date.

## 12. Piano di lavoro unico

Il piano ufficiale ammette solo correzioni fino alla chiusura di M8 e M9. L’ondata 0 rientra in questo limite; le altre richiedono le decisioni della sezione 13.

| Ondata | Contenuto | Pacchetti da riusare | Criterio di uscita |
| --- | --- | --- | --- |
| 0. Verità e controlli | D01-D08, D14 | PK-02, 03, 08, 16, 38 | Il sito descrive gli stati reali; nessun controllo accetta i casi negativi |
| 1. Grafo e capacità | D09, D16, D18, D19, D20, misura di 14 giorni | PK-01, 06, 09, 12, 13 | Pilota di 12 relazioni concluso, tasso d’errore misurato, lacune chiuse o motivate |
| 2. Provenienza e storia | D10, D12, D13, D15, D17 | PK-04, 05, 06, 07, 10, 17, 26 | Una rettifica attraversa tutte le superfici; origini distinte calcolabili |
| 3. Scoperta | D11, ponti, analisi dei concetti, ipergrafo, coda submodulare, sanzioni UE | PK-11, 14, 25, 27, 28 | Ogni metodo in shadow con quota utile misurata |
| 4. Portale e dati | Fascicoli, schede Paese, HHI, MCP pubblico | PK-18, 22, 24, 29, 30, 37 | Stessi ID su sito, export e MCP; ogni indicatore ha un denominatore |
| 5. Statistica | D21 | PK-32, 33, 34, 35, 36 | Metodo calibrato, oppure rapporto di inidoneità |

### Incarichi per l’implementazione

| # | Incarico | Ondata | Prova richiesta |
| --: | --- | --: | --- |
| 1 | Etichette di revisione nella Sala situazione | 0 | Test sui tre stati |
| 2 | Registro delle esecuzioni e pagina `/stato/` | 0 | Esecuzioni e lacune reali visibili |
| 3 | PK-38: rifiuto dei quattro casi negativi | 0 | Test prima e dopo, un caso alla volta |
| 4 | Cancello di idoneità legato a metodo, dataset e revisione | 0 | Decisione di altro metodo respinta |
| 5 | Conteggi di coda e README generati | 0 | Somma uguale ai record in `data/` |
| 6 | URL dell’audit riportati in 102 eventi | 0 | Differenza dati, stati di revisione invariati |
| 7 | Protocollo `ai_verified` per le relazioni | 1 | Pilota di 12, una PR per relazione, seconda verifica separata |
| 8 | Misura dei flussi per corsia | 1 | Saldo giornaliero per 14 giorni |
| 9 | Campione di 60 record con altro fornitore | 1 | Errori per tipo e intervallo di Wilson |
| 10 | Riconciliazione del 23 e 24 dicembre | 1 | Ricevuta o limite motivato |
| 11 | Registro dei gruppi editoriali | 1 | Due testate dello stesso gruppo contate una volta |
| 12 | GitHub App per il merge | 1 | Token personale revocato |
| 13 | Tassonomia dei predicati e mappatura | 2 | Campione con verifica del ruolo accusatore e accusato |
| 14 | Genealogia e ricevute delle fonti | 2 | Comunicato ripreso più volte contato una volta |
| 15 | Prova di ritiro di una fonte decisiva | 2 | Aggiornamento su tutte le superfici e lingue |
| 16 | Ponti, analisi dei concetti e ipergrafo in shadow | 3 | Quota utile su un campione, nessun risultato pubblico |
| 17 | Pilota sulle sanzioni UE | 3 | Evento, relazione e data per ogni modifica |

Ordine di partenza: incarichi 1-6 in parallelo, perché toccano aree diverse; il 7 dopo la decisione del titolare; l’8 subito, perché richiede 14 giorni.

### Regole di consegna

- Congelare la revisione e riprodurre il difetto prima di correggerlo.
- Una PR per incarico, con test fallito prima e superato dopo.
- Nessuna modifica a soglie o risultati attesi per ottenere un esito verde.
- Nessuna ipotesi promossa e nessuna verifica IA presentata come umana.

## 13. Decisioni del titolare

La prima decisione sblocca più lavoro di tutte le altre.

| # | Decisione | Raccomandazione | Che cosa blocca |
| --: | --- | --- | --- |
| 1 | Relazioni pubbliche verificate solo da IA | **Approvata il 29 dicembre 2026** per Stati, istituzioni e organizzazioni, pilota sulle 12 pronte. Estensione alle persone richiesta dal titolare, solo su atti ufficiali e dopo i prerequisiti. Vedi `OEM_Protocollo_relazioni_ai_verified_2026-12-29.md` | Ondata 1 e crescita del grafo |
| 2 | EXT-001/034, esclusi da ogni via automatica | Riesame a gruppi con il protocollo attuale; persone e casi contestati restano esclusi | 34 eventi |
| 3 | Eventi E3 ed E4 | Restano fuori dalla via ordinaria, con categoria visibile | EXT-035, 038, 055, 111 |
| 4 | Perimetro congelato | Accettare o respingere i 33 pacchetti in attesa, prima dell’ondata 3 | Nuove funzioni |
| 5 | Secondo fornitore IA | Sì, solo per il campione mensile | Misura dell’errore |
| 6 | Ricorrenze come quella del GRU | Interne fino a una ricerca dedicata | Uso pubblico dell’analisi dei concetti |
| 7 | Soglie operative | Coda sotto 10, copertura sistematica entro 7 giorni, 30 giorni senza interventi ordinari. Da fissare dopo la misura di 14 giorni | Giudizio di autonomia |

## 14. Riproducibilità, limiti e fonti

Tutti i conteggi si riferiscono al [commit `be15c2c`](https://github.com/amattis96/our-enemies-monitor/commit/be15c2cf76831a09cb9aec3dce0afbfa29a2d401). Le prove sono state eseguite su una copia locale: nessuna modifica al repository.

### Caso di regressione per PK-38

Ogni variante, da sola, oggi restituisce `package_closable: true`.

| Variante | Input | Esito atteso |
| --- | --- | --- |
| ID sconosciuto | `evaluated_ids: ["A", "UNKNOWN"]` | Errore esplicito |
| Duplicato | `acquisition.record_ids: ["A", "A"]` | `duplicate_records_emitted: 1` |
| Ritiro | `retracted_at` precedente ad `as_of` | Record consultabile, non utilizzabile come prova |
| Anomalia aperta | `resolved: false`, grave | `package_closable: false` |

### Caso di regressione per il cancello

| Variante | Esito atteso |
| --- | --- |
| Decisione di `pk36_hawkes_process` passata a `runSequentialDetection` | Rifiuto |
| Oggetto `{activated: true}` senza criteri | Errore di schema |
| `elapsed_months: 1` con gli altri criteri soddisfatti | `blocked` |
| Verifica dei falsi allarmi senza periodi di controllo | Non valutabile |

### Parametri delle simulazioni

- CUSUM ed EWMA: Poisson, obiettivo 100, λ 0,2, moltiplicatore 1,5, serie fino a 5.000 periodi per i falsi allarmi e 1.000 per il ritardo, arresto al primo superamento di uno dei due.
- Modello nullo: 200 permutazioni a gradi fissi.
- Coda submodulare: radice della copertura per tema, luogo e loro combinazione, pesi uguali.

### Limiti

- Le due analisi sono prodotte da IA. Nessuna sostituisce una revisione umana.
- Nessuna nuova verifica delle fonti geopolitiche: i giudizi sui 146 eventi storici vengono dall’audit del 25 dicembre.
- Cronologia dei task, commenti e verdetti delle PR provengono dalla lettura di Astra.
- I voti di maturità del rapporto Astra (circa 7,8 su 10) sono orientativi e non sono stati ripresi come misura.
- Le stime di smaltimento sono proiezioni lineari su nove giorni di dati.

### Fonti

- **OEM:** [repository](https://github.com/amattis96/our-enemies-monitor), [piano del motore](https://github.com/amattis96/our-enemies-monitor/blob/main/docs/roadmap/ENGINE_PLAN.md), [protocollo eventi](https://github.com/amattis96/our-enemies-monitor/blob/main/docs/automation/EVENT_RELEASE.md), [task](https://github.com/amattis96/our-enemies-monitor/blob/main/docs/automation/TASKS.md), [moduli statistici](https://github.com/amattis96/our-enemies-monitor/tree/be15c2cf76831a09cb9aec3dce0afbfa29a2d401/src/statistics), [audit del 25 dicembre](https://github.com/amattis96/our-enemies-monitor/tree/main/docs/audit/night-2026-12-25).
- **DVNS:** [repository](https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi), [pagina normativa](https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi/blob/main/src/app/dvns-law/normativa/page.tsx), [indice dei Comuni](https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi/blob/main/scripts/etl/dvns_index.py).
- **Metodi, letti come estratti di ricerca:** [garanzia dell’algoritmo greedy](https://arxiv.org/pdf/2209.09668), [errori correlati fra modelli](https://icml.cc/virtual/2025/poster/44225), [semianelli di provenienza](https://www.cs.ucdavis.edu/~green/papers/pods07.pdf), [analisi dei concetti su verbali di polizia](https://lirias.kuleuven.be/bitstream/123456789/286499/1/ESWAfinal.pdf).
- **Riferimenti indicati da Astra:** [NIST, carte di controllo](https://www.itl.nist.gov/div898/handbook/toolaids/pff/E-Handbook.pdf), [SaTScan, distribuzione del massimo](https://www.satscan.org/papers/Abrams-Gumbel2010.pdf).
- **Analisi di partenza:** `claude/Analisi_OEM_4_punti_2026-12-29.md` nel progetto e `OEM_Audit_Metodi_e_Roadmap_2026-12-29.md` di Astra.
