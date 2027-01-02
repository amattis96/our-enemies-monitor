# Fonte_53 | Recupero cronologico selettivo (23, 24, 30, 31 dicembre 2026 e 1º gennaio 2027) | 2027-01-02

Verifica mirata di copertura per le date **23, 24, 30, 31 dicembre 2026** e **1º gennaio 2027**, confrontando `data/events/EXT-*.json` e `Fonte_46`..`Fonte_52`. Copertura non esaustiva. Cutoff invariato al `2026-12-29` (`S49`). Fonti riaperte HTTP 200 il `2027-01-02`.

## Esito dell'audit di copertura

| Data | Copertura preesistente (`Fonte_46`..`Fonte_52` / `EXT-*`) | Nuovi candidati in `S53` | Esito |
| --- | --- | --- | --- |
| 2026-12-23 | `EXT-073`, `EXT-074`, `EXT-110`, `EXT-113`, `EXT-117` (annuncio 23–24/12) | `OEM-20270102-003` (contratto polacco per 46 radar SAJNA) | Lacuna chiusa (pista già segnalata in `S51`) |
| 2026-12-24 | Coperto da `S49` / `EXT-117` (resoconti del 24/12 sull'allineamento cyber UE) | Nessuno | Verifica negativa (nessun nuovo fatto distinto non coperto) |
| 2026-12-30 | `EXT-121` (vertice cyber a Palazzo Chigi); ripresa internazionale e replica del Cremlino su `EXT-125` | Nessuno | Verifica negativa (nessun nuovo fatto distinto non coperto) |
| 2026-12-31 | Nessun evento in `data/events/` con `date.start: 2026-12-31` | `OEM-20270102-001` (adozione formale OSCE 2027–2030 via procedura del silenzio) | Lacuna chiusa (completa `EXT-114`) |
| 2027-01-01 | Nessun evento in `data/events/` con `date.start: 2027-01-01` | `OEM-20270102-002` (inizio Presidenza lituana del Consiglio UE) | Lacuna chiusa |

## OEM-20270102-001 | OSCE: adozione formale per consenso delle presidenze 2027–2030 e passaggio alla Norvegia

Il 31 dicembre 2026 il Consiglio ministeriale dell'OSCE ha adottato formalmente per consenso tra i 57 Stati partecipanti la decisione sulla successione delle presidenze 2027–2030 (Norvegia 2027, Azerbaigian 2028, Austria 2029, Armenia 2030), al termine della procedura del silenzio di cinque giorni scaduta senza obiezioni. Il presidente di turno uscente e ministro degli Esteri svizzero Ignazio Cassis ha annunciato l'adozione il 31 dicembre; il segretario generale dell'OSCE Feridun H. Sinirlioğlu ha dichiarato che l'accordo rafforza la stabilità istituzionale dell'organizzazione. Il 1º gennaio 2027 la Norvegia ha assunto ufficialmente la presidenza dell'OSCE subentrando alla Svizzera.

### Evidenze e limiti

Livello proposto `E2`. Due resoconti indipendenti riaperti HTTP 200 il 2 gennaio 2027: Frontnews Georgia (31 dicembre 2026) e Islamabad Post (1º gennaio 2027).

I comunicati ufficiali sul sito OSCE (`osce.org/chairpersonship/671185` e `/671186`) hanno risposto HTTP 403 ai client automatici, pertanto il testo integrale della decisione ministeriale non è stato letto direttamente. La decisione risolve lo stallo sulla guida istituzionale e completa il consenso preliminare del Consiglio permanente del 26 dicembre (`EXT-114`), ma non autorizza nuove missioni di monitoraggio in Ucraina né modifica gli obblighi operativi degli Stati partecipanti.

## OEM-20270102-002 | UE: la Lituania assume la Presidenza di turno del Consiglio dell'Unione europea

Il 1º gennaio 2027 la Lituania ha assunto dalla Irlanda la Presidenza di turno del Consiglio dell'Unione europea per il primo semestre 2027. Il programma semestrale presentato dal governo di Vilnius indica tra le priorità principali la sicurezza e la resilienza europea, il rafforzamento della difesa aerea e anti-drone e della protezione del confine orientale dell'UE, il sostegno all'Ucraina e al suo percorso di adesione all'UE, la competitività economica e la riduzione delle dipendenze strategiche.

### Evidenze e limiti

Livello proposto `E2`. Due resoconti indipendenti riaperti HTTP 200 il 2 gennaio 2027: Daily Finland / dpa (1º gennaio 2027) e UNN (2 gennaio 2027).

Le pagine ufficiali del Consiglio UE (`consilium.europa.eu/en/council-eu/presidency-council-eu/`) e del portale governativo lituano (`lithuania.lt/lt27eu/...`) hanno risposto HTTP 403 ai client automatici. La presidenza di turno è una funzione istituzionale di coordinamento dell'agenda legislativa e politica: le priorità enunciate non costituiscono atti normativi vincolanti né stanziamenti di bilancio già approvati.

## OEM-20270102-003 | Polonia: firmato contratto da circa 8,3 miliardi di PLN per 46 radar di controllo del fuoco SAJNA

Il 23 dicembre 2026, presso lo stabilimento PIT-RADWAR di Kobyłka vicino a Varsavia, l'Agenzia polacca degli armamenti e il consorzio PGZ-NAREW (guidato da Polska Grupa Zbrojeniowa) hanno firmato un contratto del valore di circa 8,3 miliardi di PLN (circa 1,95 miliardi di euro) per la fornitura di 46 radar multifunzione di controllo del fuoco SAJNA (sviluppati in Polonia a partire dal dicembre 2012, con portata fino a 180 km). Il contratto include esca radar, addestramento, supporto logistico e integrazione nel sistema integrato di comando e controllo IBCS, a supporto dei sistemi di difesa aerea Narew e Wisła. Le consegne sono previste tra il 2030 e il 2036.

### Evidenze e limiti

Livello proposto `E2`. Due testate specializzate indipendenti riaperte HTTP 200 il 2 gennaio 2027: Militarnyi (24 dicembre 2026) e Army Recognition (31 dicembre 2026).

Il comunicato primario del Ministero della Difesa polacco non è stato letto direttamente. Si tratta di un contratto pluriennale di acquisizione industriale senza dispiegamento operativo immediato (consegne 2030–2036).

## Confronto con l'archivio

- `OEM-20270102-001` è distinto da `EXT-114` (Consiglio permanente del 26 dicembre 2026): registra l'esito formale della procedura del silenzio scaduta il 31 dicembre 2026 e il subentro effettivo della Norvegia del 1º gennaio 2027.
- `OEM-20270102-002` non ha corrispondenze in `data/events/` per la presidenza UE 2027 (`presidenza ue`: nessuna occorrenza).
- `OEM-20270102-003` chiude la pista esplicitamente lasciata aperta da `Fonte_51` («Piste non proposte: Contratto polacco per 46 radar SAJNA», 23 dicembre 2026) e non ha corrispondenze in `data/events/`.

## Piste non proposte

- Discorso di Capodanno del premier polacco Donald Tusk (1º gennaio 2027, The Kyiv Independent): dichiarazione politica e valutazione di scenario sulla pressione ibrida nel 2027, non atto operativo o evento distinto.
- Attacchi informatici al settore bancario europeo nel periodo natalizio (es. Caixa Geral de Depósitos in Portogallo del 20 dicembre, CSE in Italia e Bank of Valletta del 27 dicembre): incidenti di natura eterogenea già in parte collocati fuori dalle 5 date target o in attesa di riscontro primario dedicato.

Stato candidati, needs_review.

## Riferimenti

- R01 | Frontnews Georgia | 2026-12-31 | OSCE formally approves chairmanships for 2027–2030 | <https://frontnews.ge/en/news/osce-formally-approves-chairmanships-for-20272030>
- R02 | Islamabad Post | 2027-01-01 | Norway assumes OSCE chairmanship | <https://islamabadpost.com.pk/norway-assumes-osce-chairmanship/>
- R03 | Daily Finland / dpa | 2027-01-01 | Lithuania takes over EU helm with defence and Ukraine in focus | <https://www.dailyfinland.fi/europe/53076/Lithuania-takes-over-EU-helm-with-defence-and-Ukraine-in-focus>
- R04 | UNN | 2027-01-02 | Lithuania takes over the Presidency of the Council of the EU: what this means for Ukraine and what support it can count on | <https://unn.ua/en/news/lithuania-takes-over-the-presidency-of-the-council-of-the-eu-what-this-means-for-ukraine-and-what-support-it-can-count-on>
- R05 | Militarnyi | 2026-12-24 | After 14 Years of Development, Poland Has Ordered 46 Sajna Radars for Air Defense | <https://militarnyi.com/en/news/after-14-years-of-development-poland-has-ordered-46-sajna-radars-for-air-defense/>
- R06 | Army Recognition | 2026-12-31 | Poland Signs €1.95 Billion Deal for 46 SAJNA Fire-Control Radars to Boost National Air Defense | <https://www.armyrecognition.com/news/army-news/2026/poland-signs-eur1-95-billion-deal-for-46-sajna-fire-control-radars-to-boost-national-air-defense>
