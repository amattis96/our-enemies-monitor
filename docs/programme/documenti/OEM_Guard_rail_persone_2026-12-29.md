# Guard rail per le persone reali

29 dicembre 2026 · base `be15c2c` · destinatari: Anto e Astra · sostituisce la corsia B del protocollo `ai_verified` · versione per il repository pubblico, senza nomi

**Principio: nessuna persona è intoccabile, nessuna affermazione su una persona è libera.** Il controllo si applica alla singola affermazione, non al nome. Il motore può studiare chiunque; pubblica solo ciò che una fonte ha affermato, nello stato corretto e controllato di recente.

Il documento riduce il rischio legale, non lo elimina, e non è un parere legale.

## 1. Situazione attuale

Le persone sono già sul sito, senza un controllo dedicato.

| Verifica | Risultato |
| --- | --- |
| Persone nel grafo | 25, di cui 20 pubbliche |
| Relazioni pubbliche con una persona | 51: 31 dirette e 20 partecipazioni a eventi |
| Con URL primario | 51 su 51 |
| Con data di inizio | 0 su 51 |
| Con data dell'ultimo controllo o stato giudiziario strutturato | 0: il modello dati non prevede i campi |
| Dirette senza indicazione dei limiti | 12 su 31 |
| Che citano solo dossier interni come fonte | 47 su 51 |
| Schede indicizzabili e presenti nella sitemap | 20 su 20 |
| Informativa privacy e canale riservato | Assenti |

Un avviso generale esiste già sulle schede: "Un'attribuzione istituzionale non è una condanna". È corretto, ma non sostituisce lo stato della singola relazione.

### Priorità

1. Aggiungere limiti e attribuzione alle relazioni dirette che ne sono prive.
2. Tenere fuori dal repository pubblico piste e contestazioni su persone.
3. Usare un titolo neutro nelle schede persona.

## 2. Che cosa può fare il motore

| Funzione | Persone ammesse | Dove finisce |
| --- | --- | --- |
| Ricerca, estrazione, collegamento, ricorrenze, ipergrafo | Tutte | Area riservata |
| Domande e piste | Tutte | Area riservata; pubbliche solo in forma neutra e senza nome |
| Fatti, atti, incarichi, proprietà, sanzioni | Tutte, con i requisiti della sezione 4 | Pubblico |
| Legami affermati da una fonte | Tutte, con attribuzione | Pubblico |
| Legami dedotti dal grafo | Tutte | Solo pista, fino alla conferma di una fonte |
| Punteggi, classifiche o profili di pericolosità | Nessuna | Mai |

Una pista riservata non è un vicolo cieco: genera una ricerca. Se la ricerca trova una fonte, il legame diventa pubblicabile.

## 3. Ruoli

Il ruolo evita di trattare allo stesso modo un condannato, un ministro e una vittima.

| Ruolo | Esempi | Regola specifica |
| --- | --- | --- |
| `public_function` | Capo di governo, eurodeputato, vertice di grande azienda | Solo fatti legati alla funzione |
| `judicial_subject` | Indagato, imputato, condannato, assolto | Atto ufficiale e stato esatto |
| `designated` | Persona sanzionata | Atto, autorità, data, eventuale revoca |
| `institutionally_attributed` | Persona indicata da un governo o servizio | "Secondo [autorità]" nella frase |
| `documented_activity` | Attività descritta da inchieste o registri | Atto ufficiale o due origini indipendenti |
| `victim_or_target` | Bersaglio di spyware o di un complotto | Etichetta che esclude ogni responsabilità |

Una persona può avere ruoli diversi in relazioni diverse. Chi compare nel corpus come bersaglio deve risultare tale a colpo d'occhio.

## 4. Requisiti per pubblicare

1. **Fonte che lo afferma.** Il legame deriva dalla fonte, non dal grafo.
2. **Attribuzione nella frase.** Chi lo sostiene compare nel testo, non solo in nota.
3. **Stato esatto.** Dieci valori non intercambiabili, dall'indagine alla revoca.
4. **Formulazione dell'atto.** Reato o motivazione come scritti dall'autorità.
5. **Identità confermata.** Un'omonimia possibile blocca.
6. **Nome come nella fonte.** Se l'autorità lo abbrevia, resta abbreviato.
7. **Smentita cercata.** Se esiste, compare accanto all'accusa.
8. **Dati essenziali.** Esclusi minori, familiari, salute, indirizzi e contatti.
9. **Seconda verifica di un altro fornitore IA**, che riceve fonte e domanda prima della conclusione.
10. **Data dell'ultimo controllo**, visibile.

Se manca un requisito il record resta trattenuto, con il motivo registrato. Il motore continua a lavorarci.

## 5. Aggiornamento automatico

| Stato | Controllo ogni | Se scade |
| --- | --- | --- |
| Indagine, imputazione | 14 giorni | Avviso subito, sospensione dopo altri 14 |
| Condanna non definitiva | 30 giorni | Avviso subito, sospensione dopo altri 30 |
| Sanzione in vigore | 30 giorni | Solo avviso |
| Incarico, proprietà, attribuzione | 90 giorni | Solo avviso |
| Sanzione revocata | 180 giorni | Solo avviso |
| Condanna definitiva, assoluzione, archiviazione, prescrizione | 365 giorni | Solo avviso |

- **La sospensione per scadenza riguarda solo gli stati ancora aperti.** Un fatto definitivo non sparisce perché un controllo è in ritardo.
- **Controllo anticipato** quando una nuova fonte cita la persona, cambia un registro o arriva una contestazione.
- **Un controllo senza novità è un risultato:** registra data, query e fonti.
- **Quale fonte interrogare:** prima l'autorità che ha emesso l'atto, poi il grado successivo, infine la stampa.
- **Carico:** con 20 persone e un controllo al mese ciascuna, meno di una verifica al giorno.

Quando arriva un esito favorevole si aggiornano insieme scheda, eventi, articoli, traduzioni, export, grafo e MCP. L'esito ha la stessa evidenza dell'accusa.

## 6. Risultati possibili

| Esito | Quando | Effetto |
| --- | --- | --- |
| `publish` | Requisiti soddisfatti | Pubblico |
| `publish_notice` | Controllo scaduto o contestazione in esame | Pubblico con avviso |
| `suspend` | Contestazione documentata o stato aperto non controllato | Nascosto da ogni superficie, con motivo |
| `hold` | Requisito mancante | Non pubblicato |

A parte, `indexable` stabilisce se il fatto può comparire nei motori di ricerca. È falso per indagini, imputazioni, condanne non definitive, assoluzioni, archiviazioni, prescrizioni e revoche.

L'indicizzazione vale per scheda: basta una relazione non indicizzabile perché l'intera pagina della persona sia `noindex`.

## 7. Contestazioni e rettifiche

1. **Canale riservato:** casella dedicata, non una issue pubblica. Chi scrive può allegare documenti personali.
2. **Contestazione senza documenti:** avviso "in esame", record ancora pubblico. Così nessuno può far sparire una scheda con una semplice email.
3. **Contestazione con documento pertinente:** sospensione automatica entro 24 ore, riesame entro 14 giorni.
4. **Esito:** correzione, conferma motivata o rimozione, registrati nel registro delle rettifiche senza ripetere l'errore.
5. **Replica:** la risposta della persona viene collegata alla scheda.
6. **Lettera di un avvocato, atto giudiziario o richiesta del Garante:** nessuna risposta automatica. Si conserva tutto e si passa al legale.

La policy attuale `severe_person_error` prevede già sospensione immediata e verifica umana prioritaria. Resta l'unico intervento umano ordinario su un singolo caso.

## 8. Avvisi

Aiutano a leggere il contesto. Non correggono un errore e non sostituiscono i controlli.

**Sulla scheda di una persona**

> Questa scheda raccoglie affermazioni di fonti pubbliche. La presenza nel progetto non indica colpevolezza, ostilità o coordinamento. Chi è indagato, imputato o condannato in via non definitiva è presunto innocente. Ultimo controllo: [data]. [Segnala un errore o invia una replica]

**Accanto a uno stato non definitivo**

> [Autorità], [data]: [stato]. Procedimento non concluso. Prossimo controllo entro il [data].

**Per vittime e bersagli**

> Persona indicata come bersaglio o parte lesa. Non le è attribuita alcuna responsabilità.

**Sull'uso dell'IA**

> Raccolta e verifica sono svolte da sistemi di intelligenza artificiale, senza revisione umana del singolo record salvo diversa indicazione. L'IA può commettere errori di identità, traduzione o aggiornamento. Fa fede la fonte collegata.

**Sulle finalità**

> Progetto indipendente di informazione su interferenze, minacce ibride e dipendenze che riguardano l'Europa. Non è un registro giudiziario, non assegna punteggi alle persone e non è destinato a selezione del personale, credito, sicurezza o decisioni su singoli individui.

## 9. Area riservata

Serve una revisione limitata della decisione D1 (repository unico pubblico).

| Materiale | Dove |
| --- | --- |
| Piste, omonimie irrisolte, record trattenuti su persone | Repository privato minimo |
| Contestazioni, documenti ricevuti, corrispondenza | Casella e archivio privati, mai su GitHub pubblico |
| Nel repository pubblico | ID casuale, motivo generico, nessun nome |

- Gli ID non devono derivare dal nome: un hash di un nome si ricostruisce per tentativi.
- I nuovi nomi entrano nel repository pubblico solo alla pubblicazione.

## 10. Implementazione

Una versione di riferimento è pronta in `person-guard.patch`: funzione pura, nessuna rete, 21 test dedicati superati e suite completa a 629 su 629. Non è collegata al sito e non è stata applicata ai record esistenti, che non hanno ancora i campi richiesti.

**Limite del codice:** controlla che i campi siano completi e coerenti, non che siano veri. Se entrambi i verificatori registrano "imputato" per un indagato, la funzione non se ne accorge. Il confronto fra stato dichiarato e testo dell'atto spetta alla seconda verifica; perciò deve leggere la fonte e non solo il record.

```ts
decidePersonClaim(claim, "2026-12-29");
// imputazione controllata il 22 dicembre 2026:
// { outcome: "publish", indexable: false, reasons: [], next_check: "2027-01-05" }
```

| Passo | Intervento | Chiuso quando |
| ---: | --- | --- |
| 1 | Limiti e attribuzione nelle 12 relazioni dirette che ne sono prive | Nessuna relazione diretta su persone senza limite |
| 2 | `noindex` temporaneo sulle schede persona e titolo neutro ("OEM") | Le 20 schede fuori dalla sitemap fino al controllo |
| 3 | Casella riservata, informativa, avvisi della sezione 8 | Pagine in italiano e inglese |
| 4 | Campi di `PersonClaim` nello schema e migrazione delle 51 relazioni | 51 decisioni registrate |
| 5 | `decidePersonClaim` nel gate di pubblicazione, unico per sito, export, feed e MCP | Lo stesso record ha lo stesso esito ovunque |
| 6 | Coda dei controlli per `next_check` e sospensione automatica | Prova con un'assoluzione simulata |
| 7 | Area riservata | Nessun nuovo nome trattenuto nel repository pubblico |
| 8 | Prime pubblicazioni: G-0455 e G-0456, poi G-0452, G-0453 e G-0454 | Evento, entità e relazione coerenti, stato ricontrollato |

I passi 1 e 2 si possono fare subito. La ripartizione fra gli strumenti è in `docs/programme/PIANO.md`. Il `noindex` generale è temporaneo: ogni scheda torna indicizzabile quando supera il controllo.

Durante la migrazione le 51 relazioni restano visibili con l'avviso "controllo in corso". Quelle che non superano i requisiti vengono trattenute.

### Prove di accettazione

1. Indagato registrato come imputato, con l'atto originale a disposizione: la seconda verifica rileva la differenza e il record è trattenuto.
2. Legame dedotto dal grafo: mai pubblico, nemmeno in export, conteggi o suggerimenti.
3. Stesso fornitore per proposta e verifica: trattenuto.
4. Assoluzione: nessuna superficie mostra ancora solo l'accusa.
5. Condanna definitiva con controllo in ritardo: visibile con avviso, non sospesa.
6. Contestazione senza documenti: non rimuove il record.
7. Vittima: mai conteggiata fra attori o responsabili.
8. Ogni regola produce lo stesso esito cambiando nome, Paese e parte politica.

## 11. Basi giuridiche considerate

| Punto | Riferimento | Conseguenza nel guard rail |
| --- | --- | --- |
| Stato processuale errato | Cassazione, Sezioni Unite civili, 13200/2025 | Dieci stati distinti, blocco se incerto |
| Dati giudiziari e cronaca | Regole deontologiche del Garante, art. 12 e 13, applicabili anche a chi pubblica occasionalmente | Pubblicazione ammessa, con essenzialità e rettifica |
| Informazione da non giornalisti | Garante, provvedimento del 27 gennaio 2016 sui blog | Stesse garanzie e stessi doveri |
| Scopo giornalistico non automatico | Corte di giustizia UE, C-199/24 | Linea editoriale, fatti verificati, niente elenco di condanne fine a sé stesso |
| Esiti favorevoli e motori di ricerca | Art. 64-ter disp. att. c.p.p.; la deindicizzazione richiede comunque un bilanciamento | `noindex` per assoluzioni e archiviazioni |
| Archivi e passare del tempo | Corte EDU, Hurbain c. Belgio, 2023 | Riesame periodico anche dei casi chiusi |
| Azioni abusive | D.lgs. 194/2026, in vigore dall'8 novembre 2026 | Tutela limitata alla materia civile con implicazioni transfrontaliere |

## 12. Decisioni del titolare

| # | Decisione | Stato |
| ---: | --- | --- |
| 1 | `noindex` temporaneo sulle 20 schede | Approvata il 29 dicembre 2026 |
| 2 | `noindex` stabile per stati aperti ed esiti favorevoli | Approvata il 29 dicembre 2026 |
| 3 | Titolo neutro sulle schede persona | Inclusa in P1 |
| 4 | Area riservata per piste e contestazioni | Approvata il 29 dicembre 2026. D1 rivista solo per questo |
| 5 | Consulenza legale prima di nuovi imputati | Raccomandata. Fino ad allora restano trattenuti |

## Fonti

- [Sistema Penale, Sezioni Unite 13200/2025](https://www.sistemapenale.it/it/scheda/turchetti-la-cassazione-civile-a-sezioni-unite-in-tema-di-cronaca-giudiziaria-dare-dellimputato-allindagato-e-diffamatorio?out=print)
- [Garante, regole deontologiche](https://garanteprivacy.it/garante/doc.jsp?ID=9067692) e [newsletter sui blog](https://www.garanteprivacy.it/garante/doc.jsp?ID=4933854)
- [Corte di giustizia UE, comunicato 100/26](https://curia.europa.eu/site/upload/docs/application/pdf/2026-07/cp260100it.pdf)
- [Normattiva, D.lgs. 194/2026](https://www.normattiva.it/eli/id/2026/10/24/26G00210/ORIGINAL), letto solo l'articolo 1
- Letti come estratti di ricerca: [articolo 64-ter](https://brocardi.it/disposizioni-per-attuazione-codice-procedura-penale/titolo-i/capo-v/art64ter.html), [Hurbain c. Belgio](https://inforrm.org/2023/07/26/case-law-strasbourg-hurbain-v-belgium-grand-chamber-upholds-decision-that-order-anonymising-newspaper-archive-did-not-violate-article-10-hugh-tomlinson-kc/)
