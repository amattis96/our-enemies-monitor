# Verifica notturna del 25 dicembre 2026

## Esito

Sono state eseguite tutte le fasi, su due branch separati. Il branch di audit contiene solo proposte: `data/`, `sources/` e `content/` non sono stati toccati. Tutti i 146 eventi storici sono stati confrontati con fonti esterne: 106 confermati, 39 confermati in parte, 1 contraddetto. Sono emersi 11 collegamenti fra relazioni ed eventi sbagliati e circa 30 errori di data, cifra o attribuzione in record già pubblicati. Il sito, nell'altro branch, non ha più scorrimento orizzontale né violazioni critiche di accessibilità nelle 117 pagine misurate.

Ogni risultato è stato prodotto da agenti AI e, salvo dove indicato, rivisto da un secondo agente. Nessuna voce ha approvazione umana.

## Fasi

Il tasso di errore viene da un campione casuale di 77 voci, riaperte da agenti che non avevano lavorato alla fase: 5 errori in tutto, corretti nei file. Nessuna fase supera la soglia di inaffidabilità (oltre 2 su 10). Il campione è piccolo: altri errori simili sono probabili nelle voci non estratte.

| Fase | Stato | Elementi | Che cosa manca | Errori nel campione |
|---|---|---|---|---|
| 1. Predicati | completa | 458 relazioni: 43 mappabili, 139 da rivedere, 276 senza predicato | giudizio di utilità dei candidati non indipendente | 0 su 10 |
| 2. Collegamenti e identità | completa | 83 collegamenti, 220 identità (143 proposte) | 77 identità da verificare | 0 su 10 |
| 3. Interfaccia | completa | 117 pagine, 10 larghezze | Firefox, iPhone reale, bacheca con il tocco | 1 su 10, 2 non verificabili |
| 4. SEO e GEO | completa | 1.155 pagine, avvisi da 1.667 a 17 | 14 avvisi dipendono da testi in `data/` | 0 su 7, 1 non verificabile |
| 5. Redazione | completa | 20 lacune, 12 idee, 3 bozze | quarta bozza non scritta: meglio tre solide | 1 su 10 |
| 6 e 9. Fonti | completa | 146 eventi, 176 collegamenti controllati | 76 collegamenti bloccano i controlli automatici | 1 su 10 |
| 7. Pacchetti | completa | 33 pacchetti, 58 criteri: 9 soddisfatti | nota sull'automazione non rivista | 1 su 10 |
| 8. Ipotesi | completa | 32 ipotesi: 20 invariate, 9 non determinabili, 3 rafforzate | due riviste solo sul corpus | 1 su 10 |

## Decisioni richieste al titolare

1. **Correggere i record sbagliati.** Partire da TL-0011 e dalle 11 relazioni: sono già pubblicati e la correzione è chiara. Elenco in `phase6-sources/record-errors.md`.
2. **Unire la PR del sito.** Consigliato: non tocca dati né regole di pubblicazione.
3. **Accettare o correggere i 43 predicati mappabili** (fase 1). Senza, cinque generatori su sette restano a zero candidati.
4. **Mettere il controllo SEO in CI e far leggere a `/stato/` la cartella giusta.** Piccoli interventi, in `phase7-packages/matrix.md`.
5. **Scegliere le bozze.** La più pronta è `DRAFT-01`, sul confine bielorusso. Per `DRAFT-02` decidere sui manuali di EnergyOrb; per `DRAFT-03` se nominare l'AISI sulla base della stampa.
6. **Leggere le note di sicurezza**, che non sono nel repository: `~/oem-notte-work/SICUREZZA_PRIVATO.md`.

## I dieci risultati più importanti

1. TL-0011: la Francia ha attribuito al GRU l'interferenza del 2017 (diplomatie.gouv.fr, 29 aprile 2025). Il record dice il contrario.
2. G-0091–G-0096, G-0007, G-0060, G-0082, G-0046, G-0110: collegate all'evento sbagliato già nel file originale.
3. TL-0054 e TL-0025: ad APT31 è attribuita la ricognizione contro parlamentari, non l'intrusione nella Electoral Commission (gov.uk).
4. TL-0076: la quota di gas russo non indica la base. 40% e 10% sono sulla domanda; sulle importazioni la Commissione europea dà 45% e 12%.
5. PK-14 e PK-38: alla data del 1° giugno 2024 la prova a ritroso lascia passare riferimenti a eventi futuri in 10 candidati su 221 (`src/discovery/backtest.ts:254`).
6. PK-08: `/stato/` mostra zero esecuzioni, ma una è archiviata (`src/engine/manifest.ts:463`).
7. H31 ed EXT-024: superati dalle 145 designazioni UE del 16 novembre 2026.
8. Ungheria, Serbia, Montenegro e Svizzera non compaiono nel corpus; mancano i casi in cui un'accusa è caduta.
9. A7: la decisione PESC 2025/1435 collega la società ai pagamenti a elettori moldavi nel 2024. Il corpus non la registra.
10. H19, H20, H29: il revisore ha annullato tre giudizi troppo netti. Nessuna delle 32 ipotesi è dimostrata.

## Decisioni prese in autonomia, blocchi, errori del processo

- Il lavoro è stato svolto dall'app e non dal terminale; il titolare ha autorizzato a discostarsi dal piano. Le prove finali sul sito sono state fatte nel browser integrato, le misure automatiche precedenti con script.
- Quattro file grezzi della fase 2 sono finiti per errore nel primo commit della fase 1. Rimossi nel successivo, restano nella storia del branch; ricontrollati, non contengono accuse a persone.
- Un agente ha scaricato una pagina presentandosi come browser e ne ha letta una rifiutata dal sito passando dal browser dell'app. Quelle prove sono state sostituite con un'altra fonte.
- I due manuali EnergyOrb erano in una cartella esclusa ai client automatici da `robots.txt`, notato solo dopo il download.
- Le pagine che rifiutano l'accesso non sono state aggirate. Molte verifiche si basano su letture mirate, non integrali.
- I passaggi su persone fisiche sono sostituiti da `person_claim_withheld`, salvo atti giudiziari ufficiali.
- Cinque test (`test/gh-retry.test.ts`) fallivano già su `main` in questo ambiente e falliscono ancora. Nessuna nuova regressione.

## Prossimi tre passi

1. Una PR sui dati con le correzioni della sezione 1 e 2 di `record-errors.md`.
2. Unire il sito, poi ripetere le misure su quello pubblicato.
3. Rivedere i 43 predicati e rilanciare i generatori.
