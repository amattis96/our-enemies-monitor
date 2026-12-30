# Rapporto finale del programma, 29-30 dicembre 2026

Due fornitori: Claude ha curato soprattutto le funzioni del sito, Gemini soprattutto i contenuti. Ogni PR del programma è stata approvata dall'altro fornitore. Nessuna verifica qui descritta è umana.

## Risultati misurati

| | Inizio (`be15c2c`) | Fine |
| --- | ---: | ---: |
| Eventi pubblici | 167 | 186 |
| Relazioni pubbliche | 432 | 449 |
| Eventi nuovi citati da una relazione pubblica | 0 | 17 |
| di cui presenti nel grafo come nodi | 0 | 2 |
| Articoli | 15 | 24 |
| Fonti con ricevuta di controllo | 0 | 225 |

- **Articoli:** [Graphite](https://amattis96.github.io/our-enemies-monitor/articles/ART-0101/), [inverter](https://amattis96.github.io/our-enemies-monitor/articles/ART-0102/), [A7 e Moldova](https://amattis96.github.io/our-enemies-monitor/articles/ART-0103/), [Plovdiv](https://amattis96.github.io/our-enemies-monitor/articles/ART-0104/), [depositi esplosi](https://amattis96.github.io/our-enemies-monitor/articles/ART-0105/), [sanzioni](https://amattis96.github.io/our-enemies-monitor/articles/ART-0106/), [piste verso alleati](https://amattis96.github.io/our-enemies-monitor/articles/ART-0107/), [Romania e Moldova](https://amattis96.github.io/our-enemies-monitor/articles/ART-0108/). Il nono, ART-0017, viene dai task programmati.
- **Funzioni:** [Paesi](https://amattis96.github.io/our-enemies-monitor/paesi/), [fascicoli](https://amattis96.github.io/our-enemies-monitor/fascicoli/), nuova [home](https://amattis96.github.io/our-enemies-monitor/), copertine generate, server MCP locale, stato giudiziario delle persone, [dipendenze con dati Eurostat](https://amattis96.github.io/our-enemies-monitor/dependencies/), revisione grafica di tutte le pagine.
- **Fonti:** [Fonte 49](https://github.com/amattis96/our-enemies-monitor/pull/260) copre dal 4 al 29 dicembre e chiude la lacuna del 23 e 24.
- **Pubblicazione:** protocollo a due fornitori per eventi, relazioni, articoli, ipotesi ed entità ([regole](../automation/BATCH_RELEASE.md)). La via si chiude con questo rapporto.

## Controlli finali su `main`

- **Verificato:** tutti i passi di `pnpm check`, build, collegamenti interni e SEO senza errori. In locale resta escluso il solo test `gh-retry`, che passa in CI. Aperti sul sito pubblicato gli otto articoli, tre eventi, H01, H06, Italia, un fascicolo e le pagine principali.
- **Non verificato:** resa su telefoni e tablet reali (provata solo con finestre di 402, 820 e 1280 px); lettura delle fonti da parte di una persona.

## Tasso di errore

[Campione di 60 eventi](../audit/programme-2026-12/campione/README.md), letto da Gemini:

- **Eventi `ai_verified`:** 0 errori sostanziali su 22, limite superiore 14,9%. Solo 14 avevano fonti lette direttamente; su questi il limite sale al 21,5%.
- **Eventi storici:** 2 errori sostanziali su 38 (5,3%, intervallo 1,5-17,3%).

Il campione precede i lotti del 30 dicembre: per quelli non esiste ancora un tasso misurato.

## Difetti D01-D21

- **Ricontrollati alla chiusura (D01, D04, D08):** etichetta unica, conteggi del README controllati dalla CI, test di storia isolato.
- **Consegnati con PR approvata e test, non riprovati uno per uno oggi:** D02, D03, D05, D06, D07, D09, D11, D13, D16, D18, D19.
- **Parziali:**
  - D10: 91 relazioni su 499 hanno un predicato canonico.
  - D12: 52 relazioni hanno una data di inizio e 156 un'assenza motivata; nessuna ha una data di fine.
  - D14: 126 eventi storici su 147 hanno almeno una fonte con indirizzo esterno.
  - D15: 181 fonti su 532 hanno un'origine dichiarata.
  - D17: 225 fonti su 532 hanno la ricevuta.
- **Aperti:** D20 (il merge usa ancora un token personale) e D21 (metodi non calibrati, tenuti bloccati).

## Incarichi chiusi senza pubblicazione

- **E4, E5, E6, L3, L4:** nessun altro record idoneo secondo Gemini. Dieci relazioni preparate da Claude sono state pubblicate a parte ([PR 272](https://github.com/amattis96/our-enemies-monitor/pull/272) e G-0468).
- **Relazioni trattenute:** G-0482/0485, G-0490, G-0492, G-0497, G-0499 e G-0502, perché le fonti rifiutano la lettura automatica; G-0486, che ripete G-0466; G-0500, non idonea; quelle su persone o con una sola fonte.

## Errori trovati e corretti lungo il lavoro

- Il verificatore di quattro relazioni su una persona era stato indicato senza verifica: tolto, poi verificato davvero ([PR 269](https://github.com/amattis96/our-enemies-monitor/pull/269)).
- H06 nominava una persona accanto a fondi non provati e citava una fonte che non ne parlava: domanda riscritta, fonte corretta ([PR 271](https://github.com/amattis96/our-enemies-monitor/pull/271)).
- Un'entità pubblicata sarebbe apparsa senza fonti: corretto prima del primo rilascio ([PR 276](https://github.com/amattis96/our-enemies-monitor/pull/276)).
- Il metodo di lavoro: troppe revisioni incrociate nei primi due giorni. Dal 30 sera una sola revisione per lavoro.

## Limiti noti

- G-0008 e G-0009 riportano ancora i numeri dei regolamenti di base UE. G-0446 non cita la confisca del 3 settembre 2026.
- Circa 61 editori non sono nel registro dei gruppi editoriali. Alla chiusura mancava l'inglese a 24 eventi pubblici e a 9 relazioni.
- Nella [roadmap](../roadmap/progress/) nessun pacchetto è stato promosso: 33 restano `awaiting_acceptance`, 4 bloccati e 1 rinviato. La consegna del codice non basta a dichiararli accettati.

## Decisioni che restano al titolare

1. Nuovi imputati e condannati non definitivi (G-0452/0456 e altri): serve un parere legale. Restano trattenuti.
2. Casella riservata per le rettifiche: serve un indirizzo.
3. Hosting per l'MCP pubblico e GitHub App al posto del token personale.
4. Rami da cancellare su GitHub: 41 già uniti e 18 vecchie preparazioni di import, i cui file sono tutti su `main`.

## Correzioni dopo la chiusura

Un controllo esterno ha trovato questi errori, corretti dopo il rapporto:

- **Eventi collegati al grafo:** erano indicati 20, sono 17. Il conteggio includeva tre eventi citati solo nelle note.
- **Traduzioni:** il rapporto segnalava il solo EXT-061.
- **`articles.json`:** la nota diceva che ogni articolo è rivisto da una persona. Allora 22 su 24 erano verificati solo da IA.
- **Concentrazione dei fornitori:** l'intervallo appare ora anche con una quota ignota sotto il 5%.
- **Controllo di pubblicazione:** rosso per poco più di un'ora la sera del 30 dicembre, per una nota interna di S09 ([PR 280](https://github.com/amattis96/our-enemies-monitor/pull/280)). Il sito non si è fermato.
