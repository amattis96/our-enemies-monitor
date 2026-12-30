# Registro dei gruppi editoriali (G2D)

Registro normalizzato dei valori del campo `publisher` presenti in `data/sources/*.json`, verificato al **29 dicembre 2026** (`checked_at`) nell'ambito del programma G2D ed esteso il 30 dicembre da `A5`, che lo usa nel calcolo dell'indipendenza editoriale (D16).

File dati: [`publishers.v1.json`](publishers.v1.json). Lettura: `src/pipeline/editorial-groups.ts`. Esito sugli eventi già pubblicati: [EVENTI_PUBBLICATI.md](EVENTI_PUBBLICATI.md).

## Come viene usato

- Due fonti con un gruppo in comune contano una volta. Una ripresa porta sia il gruppo di chi la pubblica sia quello dell'originale.
- Un editore non registrato, o con `owner_group: null`, è **sconosciuto**: blocca un nuovo rilascio a lotti e non ritira nulla di già pubblico.
- Per registrare un editore: il valore esatto di `publisher` in `raw_publishers`, il gruppo e una pagina che lo documenta. Una testata che dichiara di riprenderne un'altra va anche in `reprise_of`.

**Estensione del 30 dicembre:** 27 varianti di editori già presenti, le nuove voci `dpa` e `interfax-ukraine`, tre riprese. Restano 62 valori non registrati (71 fonti), quindi sconosciuti.

## Conteggi sintetici

| Metrica | Valore |
| --- | ---: |
| File totali in `data/sources/*.json` | 528 |
| Fonti con `publisher` valorizzato | 481 |
| Fonti con `publisher: null` (corpus interno `S00`–`S47` + `WEB`) | 47 |
| Valori grezzi unici non nulli di `publisher` | 295 |
| di cui registrati | 233 |
| Voci normalizzate in `publishers.v1.json` | 147 |
| Voci non istituzionali con proprietà verificata su pagina specifica (`ownership_status: "verified"`) | 72 |
| Voci istituzionali pubbliche/intergovernative (`ownership_status: "institutional"`) | 73 |
| Voci con `owner_group` sconosciuto (`ownership_status: "unknown"`, `owner_group: null`) | 2 |
| Totale voci con `owner_group` valorizzato (`verified` + `institutional`) | 145 |
| Voci con `ownership_date` effettiva documentata | 28 |
| Voci con `ownership_date: null` (data dell'assetto non documentata; valorizzato `checked_at`) | 119 |
| Gruppi proprietari condivisi da ≥ 2 voci normalizzate | 12 |
| Fonti tracciate in `reprise_of` (riprese d'agenzia, sindacazioni, comunicati terzi, depositi) | 31 |

### Distribuzione per `type` e `ownership_status`

| `type` | Voci normalizzate | `verified` | `institutional` | `unknown` | Note |
| --- | ---: | ---: | ---: | ---: | --- |
| `agenzia` | 9 | 9 | 0 | 0 | Agence Europe, Anadolu Agency, ANSA, Associated Press, dpa, IAA PortNews, Interfax-Ukraine, PAP, Reuters |
| `testata` | 55 | 54 | 0 | 1 | Testate commerciali, indipendenti, non profit ed emittenti pubbliche (`naharnet` ha `owner_group: null`) |
| `istituzione` | 73 | 0 | 73 | 0 | Istituzioni UE, organizzazioni intergovernative, governi, ministeri, parlamenti, procure, tribunali e servizi di sicurezza |
| `sconosciuto` | 10 | 9 | 0 | 1 | Think tank (CSIS, IISS), ONG (CPJ), laboratori/riviste accademiche (Citizen Lab, L'Espace Politique), società private/comunicati aziendali (Elbit Systems, GRISK International, Meta, TikTok) e base dati civica (`eodi`, con `owner_group: null`) |
| **Totale** | **147** | **72** | **73** | **2** | |

### Distribuzione delle fonti in `reprise_of`

| `kind` | Fonti | Esempi / Copertura |
| --- | ---: | --- |
| `wire_syndication` | 22 | Lanci **Reuters** (14 fonti via Internazionale, Investing.com, Quartz, Baird Maritime, Euronext, MarineLink), **Associated Press** (6 fonti via ABC News, The Washington Post, ITV News, NY1, PBS News / PBS NewsHour) **PAP** (1 fonte via Bankier.pl) e **dpa** (1 fonte via CIO) |
| `press_release_reprise` | 2 | `WEB-EXT-184` (`aiandus`, ripresa comunicato PPA estone) e `WEB-EXT-187` (`newsflash24`, dal comunicato Procura generale di Stoccarda / LKA) |
| `media_syndication` | 2 | `WEB-EXT-397` (documento CSIS ospitato da RTBF) e `WEB-EXT-137` (`cnn` / `KEYT`, articolo CNN Business sindacato su KEYT) |
| `wire_co_attribution` | 1 | `WEB-EXT-147` (`lrt-bns`, articolo LRT con attribuzione congiunta all'agenzia BNS) |
| `media_reprise` | 2 | `WEB-EXT-431` (Kyiv Post che riprende Reuters) e `WEB-EXT-012` (`ansa`, lancio `ANSA / Tg1` che riprende il Tg1 RAI) |
| `institutional_release_coverage` | 1 | `WEB-EXT-004` (`reuters`, attribuzione `Reuters / polizia UK`) |
| `regulatory_filing_mirror` | 1 | `WEB-EXT-271` (`elbit-systems`, comunicato depositato via SEC EDGAR Form 6-K) |
| **Totale** | **31** | Mappate per `source_id` sia in `reprise_of` a livello radice sia dentro la singola voce editoriale |

## Metodologia

Descrive il lavoro di G2D del 29 dicembre, con i conteggi di quel giorno.

1. **Estrazione integrale:** sono stati letti tutti i 383 record in `data/sources/*.json`, verificando la copertura al 100% dei 204 valori grezzi non nulli (nessuna stringa omessa o duplicata) e registrando separatamente i 46 record con `publisher: null`.
2. **Fonti documentali specifiche della proprietà (`ownership_source`):**
   - Per tutte le **70 voci non istituzionali verificate** (`ownership_status: "verified"`), `ownership_source` punta a una pagina specifica che documenta l'assetto proprietario (pagina *chi siamo* / *about*, *impressum* o note legali, registro imprese/charity/SEC, comunicato stampa o cronaca stampa dell'acquisizione), mai a una home page generica.
   - Per le **73 voci istituzionali** (`ownership_status: "institutional"`), `ownership_source` punta alla pagina ufficiale dell'istituzione o, per i forum privi di segretariato permanente (`g20`), direttamente al testo ufficiale della dichiarazione citata (`doral-declaration.pdf`).
   - Dove manca un soggetto proprietario documentabile (`eodi`, `naharnet`), `owner_group`, `ownership_source` e `ownership_date` restano `null` con `ownership_status: "unknown"`.
3. **Separazione tra data della proprietà e data di verifica:** `ownership_date` riporta solo la data effettiva e documentata dell'acquisizione, registrazione o atto istitutivo (**28** voci; `null` per le restanti **117** voci in cui la data non è documentata dalla fonte citata). La data del controllo del registro è registrata separatamente nel campo `checked_at` (`"2026-12-29"`) su tutte le 145 voci.
4. **Tracciamento leggibile dalla macchina delle riprese (`reprise_of`):** oltre ad accorpare le varianti grezze di sindacazione sotto l'agenzia di origine (**Reuters**, **Associated Press**, **ANSA**, **Anadolu Agency**, **PAP**), il campo `reprise_of` (sia nella mappa radice indicizzata per `source_id` sia dentro ciascuna voce interessata) espone per tutte le **28** fonti derivate i campi `reprise_of`, `original_publisher_id`, `original_owner_group`, `republished_by`, `kind` e `basis`, consentendo ad `A5` di non conteggiare come conferme indipendenti riprese di comunicati istituzionali (`aiandus`, `newsflash24`), attribuzioni congiunte con agenzie (`lrt-bns`, `ansa`/`Tg1`, `reuters`/`polizia UK`) e sindacazioni (`cnn`/`KEYT`, lanci Reuters/AP/PAP).
5. **Raggruppamento proprietario istituzionale:** per le istituzioni pubbliche, i ministeri e le agenzie dipendenti dallo stesso esecutivo condividono il medesimo `owner_group` (es. `Governo del Regno Unito`, `Governo degli Stati Uniti`, `Unione europea`, `Nazioni Unite`), mentre parlamenti, procure autonome e potere giudiziario mantengono un `owner_group` distinto in base alla separazione dei poteri. Le testate di proprietà statale o di dipartimenti governativi (`UNITED24 Media` -> `Governo dell'Ucraina`; `Stars and Stripes` -> `Governo degli Stati Uniti`) condividono il gruppo istituzionale corrispondente, con nota esplicita sull'eventuale autonomia editoriale statutaria.

## Rilievi principali per `A5` (indipendenza editoriale)

- **Consolidamento Skydance Corporation (6 ottobre 2026):** dopo la fusione Paramount–Skydance (7 agosto 2025) e la chiusura dell'acquisizione di Warner Bros. Discovery il **6 ottobre 2026** (comunicato PR Newswire / Skydance del 6 ottobre 2026), **CBS News**, **CNN** (`CNN / KEYT`) e **TVN24** (quest'ultima soggetta a revisione di sicurezza nazionale in Polonia) appartengono allo stesso gruppo proprietario (`Skydance Corporation`).
- **Passaggi proprietari 2024–2026 documentati:**
  - **la Repubblica** (GEDI): il **23 marzo 2026** K Group / **Antenna Group** ha annunciato l'acquisizione del 100% di GEDI Gruppo Editoriale (inclusa *la Repubblica*; scorporata *La Stampa* ceduta a Gruppo Sae) da Exor, che esce dal settore editoriale (comunicato ufficiale GEDI e cronaca stampa del 23 marzo 2026). Antenna Group è inoltre investitore di minoranza in **Semafor** (round gennaio 2026, non di controllo).
  - **TechCrunch**: ceduta da Yahoo al fondo **Regent LP** il **21 marzo 2025** (annuncio ufficiale TechCrunch).
  - **The Record**: edita da Recorded Future News (`therecord.media/about`), la cui controllante Recorded Future è stata acquisita da **Mastercard** il **20 dicembre 2024** (comunicato ufficiale Mastercard).
- **Riprese di comunicati ufficiali e lanci d'agenzia (`reprise_of`):** `Aiandus` (`WEB-EXT-184`, comunicato PPA estone -> `Governo dell'Estonia`), `Newsflash24` (`WEB-EXT-187`, comunicato Procura generale di Stoccarda / LKA -> `Governo del Land Baden-Württemberg`), `LRT / BNS` (`WEB-EXT-147`, attribuzione congiunta con l'agenzia BNS), `CNN / KEYT` (`WEB-EXT-137`), `ANSA / Tg1` (`WEB-EXT-012`), `Reuters / polizia UK` (`WEB-EXT-004`), `Elbit Systems via SEC` (`WEB-EXT-271`) e le 21 ripubblicazioni d'agenzia Reuters/AP/PAP sono tutte marcate in `reprise_of` affinché `A5` le tratti correttamente nel calcolo dell'indipendenza.
- **Franchising:** `Euronews Romania` (`WEB-EXT-077`) è operata in franchising da Politehnica București su marchio Euronews (Alpac Capital), con comitato editoriale e nomina del direttore concordati con Euronews; la prossimità editoriale è segnalata in `notes`.

## Sconosciuti e limiti

- **Gruppi proprietari sconosciuti (`owner_group: null`, `ownership_status: "unknown"` — 2 voci):**
  - **European Observatory of Drone Incidents (`eodi`, `WEB-EXT-047`):** registro aperto indipendente non profit (`droneobservatory.eu`, dati CC BY 4.0) curato da un ricercatore indipendente senza società editrice o gruppo proprietario documentato; non avendo un proprietario editoriale/societario identificabile, `owner_group`, `ownership_source` e `ownership_date` restano `null`.
  - **Naharnet (`naharnet`, `WEB-EXT-285`):** portale digitale privato libanese storicamente vicino ad *An-Nahar*, privo di documentazione pubblica verificabile sulla società proprietaria attuale e sui beneficiari effettivi; `owner_group`, `ownership_source` e `ownership_date` restano `null`.
- **Quote private non pubbliche:** per alcuni editori indipendenti costituiti come società private (`Agence Europe S.A.`, `KEYWEB ΕΠΙΚΟΙΝΩΝΙΕΣ Ε.Ε.` per Proson, `Tirana Times sh.p.k.`) è verificata la società editrice legale tramite pagine ufficiali o registro imprese, ma non la ripartizione dettagliata delle quote tra soci privati; tale limite è segnalato in `notes`.
- **Accesso automatizzato alle fonti:** alcune pagine ufficiali citate in `ownership_source` (es. portali istituzionali UE/USA, SEC EDGAR, UK Charity Commission o testate protette da WAF/Cloudflare) rifiutano richieste HTTP automatizzate (`403`/verifica bot) pur risultando regolarmente indicizzate e consultabili via browser; i controlli automatici di raggiungibilità devono tenerne conto.
- **Fonti prive di `publisher`:** i 47 record elencati in `null_publisher_sources` (documenti di sintesi `S00`–`S47` e segnaposto `WEB`) non hanno `publisher` in `data/sources/` e restano esclusi dal conteggio dei gruppi editoriali.
