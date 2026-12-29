# Registro dei gruppi editoriali (G2D)

Registro normalizzato di tutti i valori del campo `publisher` presenti in `data/sources/*.json` al **29 dicembre 2026**, predisposto nell'ambito del programma G2D come base dati per il calcolo dell'indipendenza editoriale (`A5` / D16).

File dati: [`publishers.v1.json`](publishers.v1.json).

## Conteggi sintetici

| Metrica | Valore |
| --- | ---: |
| File totali in `data/sources/*.json` | 383 |
| Fonti con `publisher` valorizzato | 337 |
| Fonti con `publisher: null` (corpus interno `S00`–`S47` + `WEB`) | 46 |
| Valori grezzi unici non nulli di `publisher` | 204 |
| Voci normalizzate in `publishers.v1.json` | 145 |
| Voci con `owner_group` verificato | 144 |
| Voci con `owner_group` sconosciuto (`null`) | 1 |
| Gruppi proprietari condivisi da ≥ 2 voci normalizzate | 12 |

### Distribuzione per `type`

| `type` | Voci normalizzate | Note |
| --- | ---: | --- |
| `agenzia` | 7 | Agence Europe, Anadolu Agency, ANSA, Associated Press, IAA PortNews, PAP, Reuters |
| `testata` | 55 | Testate commerciali, indipendenti, non profit ed emittenti pubbliche |
| `istituzione` | 73 | Istituzioni UE, organizzazioni intergovernative, governi, ministeri, parlamenti, procure, tribunali e servizi di sicurezza |
| `sconosciuto` | 10 | Soggetti non riconducibili ad agenzia/testata/istituzione pubblica: think tank (CSIS, IISS), ONG (CPJ), laboratori/riviste accademiche (Citizen Lab, L'Espace Politique), basi dati civiche (EODI), società private/comunicati aziendali (Elbit Systems, GRISK International, Meta, TikTok) |

## Metodologia

1. **Estrazione integrale:** sono stati letti tutti i 383 record in `data/sources/*.json`, verificando la copertura al 100% dei 204 valori grezzi non nulli (nessuna stringa omessa o duplicata) e registrando separatamente i 46 record con `publisher: null`.
2. **Normalizzazione delle ripubblicazioni d'agenzia:** in coerenza con la regola di indipendenza di `A5` («un'agenzia ripresa da più testate conta una volta»), le varianti grezze che riprendono lanci d'agenzia sono accorpate sotto l'agenzia di origine:
   - **Reuters** (11 varianti grezze, incluse riprese via Internazionale, Investing.com, Quartz, Baird Maritime, Euronext, MarineLink e `Reuters / polizia UK`);
   - **Associated Press** (7 varianti grezze, incluse riprese via ABC News, The Washington Post, ITV News, NY1, PBS News / PBS NewsHour);
   - **ANSA** (2 varianti grezze, inclusa `ANSA / Tg1`);
   - **Anadolu Agency** (2 varianti grezze);
   - **Polska Agencja Prasowa (PAP)** (`PAP, via Bankier.pl`).
3. **Raggruppamento proprietario e verifica al 29 dicembre 2026:** per ciascun editore sono stati verificati la ragione sociale, il gruppo controllante più recente, una fonte documentale canonica (`ownership_source`) e la data/anno dell'assetto proprietario o della verifica (`ownership_date`).
   - Per le istituzioni pubbliche, i ministeri e le agenzie dipendenti dallo stesso esecutivo condividono il medesimo `owner_group` (es. `Governo del Regno Unito`, `Governo degli Stati Uniti`, `Unione europea`, `Nazioni Unite`), mentre parlamenti, procure autonome e potere giudiziario mantengono un `owner_group` distinto in base alla separazione dei poteri.
   - Le testate di proprietà statale o di dipartimenti governativi (es. `UNITED24 Media` -> `Governo dell'Ucraina`; `Stars and Stripes` -> `Governo degli Stati Uniti`) condividono il gruppo istituzionale corrispondente, con nota esplicita sull'eventuale autonomia editoriale statutaria.

## Rilievi principali per `A5` (indipendenza editoriale)

- **Consolidamento Skydance Corporation (6 ottobre 2026):** dopo la fusione Paramount–Skydance (7 agosto 2025) e il completamento dell'acquisizione di Warner Bros. Discovery il 6 ottobre 2026, **CBS News**, **CNN** (`CNN / KEYT`) e **TVN24** (quest'ultima soggetta a revisione di sicurezza nazionale in Polonia) appartengono allo stesso gruppo proprietario (`Skydance Corporation`).
- **Passaggi proprietari 2024–2026 verificati:**
  - **la Repubblica** (GEDI): ceduta da Exor ad **Antenna Group** (marzo 2026); Antenna Group è inoltre investitore di minoranza in **Semafor** (round gennaio 2026, non di controllo).
  - **TechCrunch**: acquisita da **Regent LP** da Yahoo (marzo 2025).
  - **The Record**: edita da Recorded Future, acquisita da **Mastercard** (20 dicembre 2024).
- **Riprese di comunicati ufficiali su portali terzi:** `Aiandus` (`WEB-EXT-184`, ripresa comunicato PPA estone) e `Newsflash24` (`WEB-EXT-187`, ripresa comunicato Procura generale di Stoccarda / LKA) hanno un editore commerciale distinto, ma ripubblicano atti istituzionali già coperti da fonti ufficiali; non vanno quindi conteggiate come conferme redazionali indipendenti.
- **Franchising e attribuzioni miste:** `Euronews Romania` è operata in franchising da Politehnica București su marchio Euronews (Alpac Capital); `LRT / BNS` (`WEB-EXT-147`) combina l'emittente pubblica lituana LRT con l'agenzia BNS.

## Sconosciuti e limiti

- **Gruppo proprietario sconosciuto (`owner_group: null`):** **Naharnet** (`WEB-EXT-285`), portale digitale privato libanese storicamente vicino ad *An-Nahar*, ma privo di documentazione pubblica verificabile sulla società proprietaria attuale e sui beneficiari effettivi. Conformemente alla regola «sconosciuto resta sconosciuto», `owner_group`, `ownership_source` e `ownership_date` restano `null`.
- **Quote private non pubbliche:** per alcuni editori indipendenti costituiti come società private (`Agence Europe S.A.`, `KEYWEB ΕΠΙΚΟΙΝΩΝΙΕΣ Ε.Ε.` per Proson, `Tirana Times sh.p.k.`) è verificata la società editrice legale ma non la ripartizione dettagliata delle quote tra soci privati; tale limite è segnalato in `notes`.
- **Fonti prive di `publisher`:** i 46 record elencati in `null_publisher_sources` (documenti di sintesi `S00`–`S47` e segnaposto `WEB`) non hanno `publisher` in `data/sources/` e restano esclusi dal conteggio dei gruppi editoriali.
