---
source_id: "T-CAV-001"
source_kind: "thematic_osint"
created_at: "2026-12-10"
research_cutoff: "2026-12-10"
language: "it"
status: "proposed"
schema_version: "1.0"
canonical_data_integrated: false
advances_incremental_osint_cutoff: false
baseline_corpus: ["S03", "S08"]
case_key: "EU-SUBMARINE-CABLES-HUBS-REPAIR-2026"
---

# Fonte TEMA | Cavi sottomarini UE: Regional Cable Hubs vs capacità di riparazione

**Our Enemies Monitor | Fonte tematica OSINT | Cutoff 10 dicembre 2026 | Stato: proposta non integrata nel database canonico.**

> **Domanda centrale:** cosa possono cambiare concretamente, nei tempi di ripristino dopo un guasto a un cavo sottomarino, i Regional Cable Hubs (DIGITAL-ECCC-2027-DEPLOY-CYBER-11-REGCABH) e i bandi CEF per la capacità di riparazione?
>
> **Avvertenza:** il dossier distingue proposta, finanziamento assegnato e capacità effettivamente operativa. Le conclusioni marcate come inferenza nel registro non sono fatti documentati. Nessun incidente citato è qualificato qui come sabotaggio.

## Limiti della ricerca

- Documenti non pubblici o non consultati: Appendice 3 del Work Programme Digital Europe, grant agreement e allegato tecnico di Merikarhu, grant agreement dei due hub.
- L'Annex 2 dell'Expert Group UE è stato letto da una copia mirror, non dal sito della Commissione.
- Il kick-off dell'hub mediterraneo è documentato solo da una comunicazione di un partner.
- Le durate per fase degli incidenti baltici 2024-25 sono disponibili solo per C-Lion1; gli altri valori sono aggregati secondari.
- Ricerca svolta con assistenza AI (Claude); nessuna revisione umana o di Task C.

## Sintesi

In condizioni ordinarie nessuno dei due strumenti accorcia in modo misurabile il tempo medio di riparazione di un cavo telecom. Entrambi agiscono sulla coda della distribuzione: i casi in cui una nave commerciale non è disponibile, i guasti sono simultanei o il mare è conteso. Al 10 dicembre 2026 nessuna delle due capacità risulta operativa.

- **Regional Cable Hubs** (Digital Europe, gestiti da ECCC): sorveglianza, quadro situazionale quasi in tempo reale, scambio informativo, dichiarazione dell'emergenza. Accelerano la decisione e l'attribuzione, non la riparazione.
- **Moduli di riparazione** (CEF Digital, gestiti da HaDEA): attrezzatura custodita in porto e imbarcabile entro 3 giorni su navi pre-configurate. Agiscono sulla disponibilità della nave, l'unico collo di bottiglia che il bando affronta direttamente.
- **Baseline**: nel Baltico una riparazione su cavo non ripetuto richiede in media 4-6 giorni; in Europa i ritardi per nave non disponibile riguardano il 2-3% dei guasti. Gli incidenti baltici 2024-25 hanno però richiesto 10-33 giorni.
- **Fuori dal perimetro**: permessi, tempi dei ricambi, meteo e ghiaccio, disponibilità di equipaggi e assicuratori in acque contese, cavi elettrici (Estlink 2 fuori servizio circa sei mesi).
- **Stato**: hub finanziati con 5,8 milioni e avviati come progetti; Merikarhu (Baltico) con grant firmato il 13 novembre 2026; bando da 40 milioni per Mediterraneo e Atlantico chiuso il 25 novembre e in valutazione.

## I due bandi a confronto

I due strumenti nascono dallo stesso Action Plan (JOIN(2025) 9) ma coprono fasi diverse: gli hub il rilevamento, i moduli la riparazione. Il collegamento formale è uno solo: l'hub è l'autorità attesa a richiedere l'impiego dei moduli.

| Dimensione | Regional Cable Hubs | Capacità di riparazione |
| --- | --- | --- |
| Bando di riferimento | [DIGITAL-ECCC-2027-DEPLOY-CYBER-11-REGCABH](https://cybersecurity-centre.europa.eu/document/download/8e1d6074-95ed-4b23-8bd3-2ca42b096411_en?filename=Call+Document++DEP+11.pdf) (predecessore: CYBER-09-CABLEHUBS 2025) | [CEF-DIG-2026-CABLE-REPAIR-CAPACITIES-WORKS](https://ec.europa.eu/info/funding-tenders/opportunities/docs/2021-2027/cef/wp-call/2026/call-fiche_cef-dig-2026-cable-repair-capacities_en.pdf) (predecessore: [pilota Baltico](https://ec.europa.eu/info/funding-tenders/opportunities/docs/2021-2027/cef/wp-call/2026/call-fiche_cef-dig-2026-cable-repair-capacities-pilot_en.pdf)) |
| Programma e gestore | Digital Europe, ECCC | CEF Digital, HaDEA |
| Fase del ciclo | Rilevamento e coordinamento | Risposta e riparazione |
| Cosa finanzia | Processi, strumenti e servizi per rilevare minacce, quadro situazionale quasi in tempo reale, incident reporting, scambio informativo fra autorità | Moduli di riparazione (ricambi, ripetitori, giuntura, OTDR, gestione cavo, gru e ROV), pre-configurazione navi, formazione; stoccaggio fino al 10% |
| Cosa non finanzia | Nessun obiettivo di ripristino; la riparazione compare solo come coordinamento opzionale dei moduli | Esercizio e manutenzione, affitto dei depositi, nuove navi |
| Richiedenti | Consorzio di autorità di almeno 2 Stati del bacino | Solo enti pubblici con mandato di emergenza (protezione civile, guardie costiere, marine) |
| Bilancio | 5 milioni, circa 2,5 per progetto, 70% di cofinanziamento | 40 milioni, circa 20 per progetto, 50% di cofinanziamento |
| Copertura | Bacini non ancora coperti o estensione degli hub esistenti | Mediterraneo e Atlantico, regioni ultraperiferiche incluse |
| Durata | 36 mesi indicativi | Fino a 24 mesi |
| Calendario | Scadenza 14 gennaio 2027; esiti aprile 2027; firma ottobre 2027 | Scadenza prorogata al 25 novembre 2026; firma originariamente prevista in primavera 2027 |
| Requisito temporale | Nessuno | Imbarco entro 3 giorni dall'arrivo della nave; almeno 3 navi pre-configurate disponibili per 10 anni |
| KPI | Numero di strumenti e di processi istituiti | Tempo medio stimato di riparazione "rapido", senza valore numerico |

## Stato: proposta, finanziamento, capacità operativa

Ogni componente è al massimo nella fase "finanziamento assegnato": nessuna fonte documenta un hub che emette allerte o un modulo consegnato e imbarcabile.

| Componente | Proposta | Finanziamento assegnato | Capacità operativa |
| --- | --- | --- | --- |
| Hub Baltico (FI con DK, DE, EE, LV, SE) | Selezionata giugno 2026 | 2,5 milioni ([IP/26/1429](https://ec.europa.eu/commission/presscorner/api/files/document/print/en/ip_26_1429/IP_26_1429_EN.pdf)); firma del grant non documentata | Nessuna evidenza; il coordinatore finlandese di Merikarhu lo definisce "futuro" ([NESA](https://www.huoltovarmuuskeskus.fi/en/a/finland-sweden-and-estonia-strengthen-submarine-cable-repair-preparedness-in-the-baltic-sea-eu-to-contribute-almost-10-million-euros-in-funding)) |
| Hub Mediterraneo (IT con GR, CY, MT) | Selezionata giugno 2026 | 3,3 milioni ([IP/26/1429](https://ec.europa.eu/commission/presscorner/api/files/document/print/en/ip_26_1429/IP_26_1429_EN.pdf)) | Progetto "EU MED HUB" avviato con kick-off a Roma il 27-28 ottobre 2026 (fonte: comunicazione di un partner, non ufficiale); nessuna operatività documentata |
| Nuovi hub o estensioni (REGCABH 2027) | Bando aperto fino al 14 gennaio 2027 | 5 milioni disponibili, nulla assegnato | Firma prevista ottobre 2027 |
| Moduli Baltico: Merikarhu (FI con EE, SE) | Selezionata, decisione della Commissione dell'8 ottobre 2026 | 9,55 milioni UE su circa 19 di costo; grant firmato il 13 novembre 2026 ([HaDEA](https://hadea.ec.europa.eu/news/cef-digital-contract-signed-new-emergency-submarine-cable-repair-capacity-project-baltic-sea-2026-11-13_en)) | Nessuna data di prontezza; nave non nominata; partecipazione svedese subordinata alla firma degli accordi |
| Moduli Mediterraneo e Atlantico | Bando chiuso il 25 novembre 2026, proposte in valutazione | 40 milioni disponibili, nulla assegnato | Nessuna |
| EU Cable Vessels Reserve Fleet | Solo proposta di medio termine nell'[Action Plan](https://data.consilium.europa.eu/doc/document/ST-6444-2025-INIT/en/pdf) | Nessuno | Nessuna |

Le dotazioni non sono state assorbite per intero. Il bando hub 2025 disponeva di 10 milioni, ha ricevuto 5 proposte e ne ha assegnati 5,8. Il pilota Baltico disponeva di 20 milioni e ha finanziato un solo progetto per 9,55.

## Dove si perde tempo oggi

Nel caso C-Lion1 (novembre 2024) 7 degli 11 giorni di interruzione sono trascorsi prima che iniziasse il lavoro in mare, perché la nave è arrivata da Calais. È la fase su cui i moduli promettono di intervenire; le altre fasi restano invariate.

| Fase | Durata tipica in Europa | C-Lion1, nov. 2024 |
| --- | --- | --- |
| Rilevamento del guasto | Immediato da monitoraggio dell'operatore | Guasto rilevato alle 04:04 del 18 novembre |
| Disponibilità e mobilitazione nave | Circa 24 ore per caricare ricambi; ritardi per nave non disponibile nel 2-3% dei guasti (Baltico: 1 caso nel 2022) | Partenza da Calais il 21 novembre, dopo 3 giorni |
| Transito | Baltico circa 1 giorno; Atlantico e Mediterraneo 1-5 giorni | Arrivo sul sito il 25 novembre, dopo 4 giorni |
| Permessi | Baltico: permessi pluriennali; Atlantico e Mediterraneo: un permesso per guasto, spesso sul percorso critico | Non documentato |
| Riparazione e test | Baltico 3-5 giorni; cavi ripetuti 5-10; sostituzione apparati +3-6 | Completata la sera del 28 novembre, circa 3,5 giorni |
| Ricambi del fornitore originale | Fino a 12 mesi se non a magazzino | Non applicabile |
| **Totale** | **Baltico 4-6 giorni; Atlantico e Mediterraneo 7-20** | **Circa 11 giorni** |

Durate tipiche: [Expert Group UE, Annex 2, ottobre 2025](https://cdn.table.media/assets/europe/submarine_cables_expert_group_mapping_risks_stress_tests_annex_fyjj1zl1m3ncdevktv9egwjld8_120905.pdf), sez. 3.3.5 e 4.6. Caso C-Lion1: comunicati [Cinia](https://www.cinia.fi/en/news/a-fault-in-the-cinia-c-lion1-submarine-cable-between-finland-and-germany) del [18](https://www.cinia.fi/en/news/a-fault-in-the-cinia-c-lion1-submarine-cable-between-finland-and-germany) e [29 novembre 2024](https://www.cinia.fi/en/news/cinias-c-lion1-submarine-cable-has-fully-restored).

Gli incidenti baltici 2024-25 su cavi telecom sono rientrati in servizio in 10-33 giorni; Estlink 2, cavo elettrico, è rimasto fuori servizio circa sei mesi ([Centrum Balticum, BSR Policy Briefing 8/2026](https://centrumbalticum.org/bsr-policy-briefing-8-2026)). Il ripristino del servizio non coincide con la riparazione fisica: il traffico finlandese è stato in gran parte instradato su percorsi alternativi, secondo la stampa di settore (Converge Digest, 18 novembre 2024): dato da confermare con Traficom.

## Cosa possono cambiare, fase per fase

I moduli toccano una sola fase, la disponibilità della nave; gli hub toccano la decisione di intervenire. Nessuno dei due bandi agisce su permessi, ricambi del fornitore, meteo o durata della riparazione in mare.

| Fase | Hub | Moduli | Effetto atteso sul tempo |
| --- | --- | --- | --- |
| Rilevamento del guasto | Marginale: il guasto lo rileva l'operatore | Nessuno | Nessuno |
| Identificazione della nave sospetta, attribuzione | Sì: fusione dati, quadro situazionale | Nessuno | Nessuno sul ripristino; rilevante per deterrenza e indagine |
| Dichiarazione dell'emergenza | Sì: autorità attesa a richiedere i moduli | Prerequisito di attivazione | Può aggiungere un passaggio decisionale, non quantificato nei bandi |
| Disponibilità della nave | Coordinamento opzionale, se gli Stati lo decidono | Sì: almeno 3 navi pre-configurate (Med/Atlantico), almeno 1 (Merikarhu) | Riduzione nei casi senza nave commerciale libera |
| Imbarco dell'attrezzatura | Nessuno | Fino a 3 giorni dall'arrivo della nave in porto | Comparabile o più lento del carico ordinario (circa 24 ore) |
| Transito | Nessuno | Moduli custoditi nel bacino | Riduzione se la nave regionale è più vicina di quella commerciale |
| Permessi | Nessuno | Nessuno | Nessuno; nel Mediterraneo spesso sul percorso critico |
| Riparazione e test | Nessuno | Formazione su giunzioni universali | Nessuno documentato |

**Tre scenari** (inferenza sulle fonti citate sopra):

1. **Guasto ordinario, nave commerciale libera.** Guadagno nullo. I moduli non entrano in gioco e l'imbarco in 3 giorni non batte la mobilitazione commerciale.
2. **Nave commerciale lontana, come per C-Lion1.** Guadagno possibile di alcuni giorni sui 7 trascorsi prima dei lavori. L'entità dipende da quanto impiega la nave regionale a raggiungere il porto del modulo, dato che nessun documento fissa.
3. **Guasti simultanei, crisi, mare conteso o capacità commerciale assente.** È lo scenario per cui gli strumenti sono costruiti: si passa da un'attesa senza limite a un'opzione pubblica. Resta non provato, perché nessun modulo è stato consegnato o esercitato.

## Registro delle conclusioni

Otto conclusioni reggono il dossier; tre sono inferenze e vanno presentate come tali.

| # | Conclusione | Classe | Fonte | Da verificare |
| --- | --- | --- | --- | --- |
| C1 | Il bando REGCABH non fissa alcun obiettivo sui tempi di ripristino; i KPI obbligatori contano strumenti e processi | Fatto documentato | [Call document DEP-11](https://cybersecurity-centre.europa.eu/document/download/8e1d6074-95ed-4b23-8bd3-2ca42b096411_en?filename=Call+Document++DEP+11.pdf) | Appendice 3 del Work Programme (restrizioni di sicurezza), non letta |
| C2 | L'unico vincolo temporale dei moduli è l'imbarco entro 3 giorni; il KPI sul tempo di riparazione è privo di valore numerico | Fatto documentato | [Call fiche Works](https://ec.europa.eu/info/funding-tenders/opportunities/docs/2021-2027/cef/wp-call/2026/call-fiche_cef-dig-2026-cable-repair-capacities_en.pdf), [pilota](https://ec.europa.eu/info/funding-tenders/opportunities/docs/2021-2027/cef/wp-call/2026/call-fiche_cef-dig-2026-cable-repair-capacities-pilot_en.pdf) | Se il grant agreement di Merikarhu fissa tempi di mobilitazione della nave |
| C3 | Hub finanziati (5,8 milioni), nessuno operativo | Dichiarazione istituzionale + assenza di prova | [IP/26/1429](https://ec.europa.eu/commission/presscorner/api/files/document/print/en/ip_26_1429/IP_26_1429_EN.pdf), [NESA](https://www.huoltovarmuuskeskus.fi/en/a/finland-sweden-and-estonia-strengthen-submarine-cable-repair-preparedness-in-the-baltic-sea-eu-to-contribute-almost-10-million-euros-in-funding) | Date di firma e di avvio dei due grant; data di prima operatività; nome ufficiale dell'hub mediterraneo |
| C4 | Merikarhu: 9,55 milioni UE, circa 19 totali, firmato il 13 novembre 2026, senza data di prontezza | Fatto documentato | [HaDEA](https://hadea.ec.europa.eu/news/cef-digital-contract-signed-new-emergency-submarine-cable-repair-capacity-project-baltic-sea-2026-11-13_en), [NESA](https://www.huoltovarmuuskeskus.fi/en/a/finland-sweden-and-estonia-strengthen-submarine-cable-repair-preparedness-in-the-baltic-sea-eu-to-contribute-almost-10-million-euros-in-funding) | Nave designata, porto, classe ghiaccio, durata del progetto, firma degli accordi svedesi |
| C5 | Nel Baltico la riparazione media di un cavo telecom richiede 4-6 giorni; le navi mancano solo nel 2-3% dei guasti | Analisi commissionata dalla Commissione | [Expert Group, Annex 2](https://cdn.table.media/assets/europe/submarine_cables_expert_group_mapping_risks_stress_tests_annex_fyjj1zl1m3ncdevktv9egwjld8_120905.pdf) | Copia del report sul sito della Commissione (letta da mirror); serie annuale per il Baltico |
| C6 | Gli incidenti 2024-25 hanno richiesto 10-33 giorni, oltre la media | Fatto documentato (C-Lion1); aggregato secondario | [Cinia](https://www.cinia.fi/en/news/cinias-c-lion1-submarine-cable-has-fully-restored), [Centrum Balticum](https://centrumbalticum.org/bsr-policy-briefing-8-2026) | Cronologie fase per fase di BCS, Latvia-Gotland e degli eventi di gennaio 2025 |
| C7 | Nello scenario ordinario i moduli non riducono i tempi | Inferenza | C2 + C5 | Tempi reali di mobilitazione delle navi pre-configurate |
| C8 | Il valore dei due strumenti sta nello scenario di crisi, ancora non esercitato | Inferenza | Action Plan, NESA, C3-C4 | Esercitazioni cronometrate dopo la consegna; procedure di dichiarazione dell'emergenza degli hub |

## Tesi, obiezione, prove decisive

**Tesi per l'articolo.** L'Europa non ha comprato riparazioni più rapide ma un'assicurazione contro lo scenario peggiore: hub e moduli non toccano i 4-6 giorni di un guasto ordinario e valgono solo se le navi commerciali mancano. Al dicembre 2026 quella polizza è firmata ma non ancora in vigore.

**Migliore obiezione.** La media è la metrica sbagliata. Gli incidenti che contano, quelli baltici del 2024-25, sono durati 10-33 giorni proprio perché la nave arrivava da fuori bacino: un modulo pre-posizionato con nave regionale avrebbe tagliato la parte più lunga dell'attesa. E l'Action Plan sostiene che ridurre i tempi di risposta e riparazione abbassa il rendimento del sabotaggio, quindi produce deterrenza anche senza essere usato.

**Prove che permetterebbero di decidere:**

1. **Cronologie fase per fase degli incidenti 2024-25** (rilevamento, contratto, partenza, arrivo, permessi, riparazione) da operatori e autorità: se l'attesa della nave domina, vince l'obiezione; se dominano permessi, indagini o meteo, vince la tesi.
2. **Allegato tecnico di Merikarhu**: nave designata, porto del modulo, classe ghiaccio, tempo garantito di arrivo della nave in porto. Senza questo dato il guadagno nello scenario C-Lion1 non è calcolabile.
3. **Prima esercitazione cronometrata end-to-end**, dalla dichiarazione dell'hub alla giunzione completata, confrontata con il caso C-Lion1.
4. **Procedure operative degli hub**: chi dichiara l'emergenza, in quanto tempo, con quale soglia. Un passaggio in più può rallentare anziché accelerare.
5. **Esiti del bando Mediterraneo e Atlantico**: numero di navi pre-configurate e loro distanza dai corridoi critici, confrontati con le navi MECMA e ACMA già presenti (Catania, La Seyne-sur-Mer, Brest).
6. **Clausole di rischio guerra di assicurazioni ed equipaggi** sulle navi pre-configurate: decidono se l'opzione pubblica esiste davvero nello scenario conteso.

## Note per il corpus e discrepanze

Due passaggi del corpus esistente vanno precisati e quattro discrepanze fra fonti ufficiali vanno risolte prima della pubblicazione. Nessuna modifica è stata fatta al repository.

- **Fonte\_03** attribuisce i 347 milioni a "infrastrutture, sorveglianza e capacità di riparazione". La cifra è confermata, ma è una dotazione CEF per progetti di cavi strategici che include il bando riparazione da 20 milioni ([Commissione, 5 febbraio 2026](https://digital-strategy.ec.europa.eu/da/news/commission-increases-submarine-cable-security-eu347-million-investment-and-new-toolbox)). La sorveglianza degli hub è finanziata da Digital Europe, non da quella dotazione.
- **Fonte\_08, tabella 16.2**: la riga "Protezione cavi sottomarini" può passare da "nuovi investimenti" a "finanziato, non operativo", con le date di questo dossier.
- **Date del pilota Baltico**: HaDEA indica apertura il 5 febbraio e chiusura il 6 maggio 2026; la presentazione della Commissione al Consiglio ([WK 15578/2026](https://data.consilium.europa.eu/doc/document/WK-15578-2026-INIT/en/pdf)) indica 17 marzo e 30 giugno. Da verificare sul portale (possibile modifica del bando).
- **Scadenza Mediterraneo e Atlantico**: 8 ottobre nella call fiche, prorogata al 25 novembre 2026. Parte della stampa riporta ancora la data originaria.
- **Importo Merikarhu**: 9,5 milioni nella comunicazione della Commissione, 9,55 in quelle di NESA e Traficom. Usare 9,55 indicando l'arrotondamento.
- **Perimetro Merikarhu**: il bando CEF finanzia moduli per cavi telecom; NESA dichiara un perimetro telecom ed energia. Da chiarire quale parte è coperta da fondi nazionali.
- **Nomenclatura**: i bandi CEF parlano di "Regional Surveillance Hub", quelli Digital Europe di "Regional Cable Hub". Nel grafo conviene un solo nodo per bacino con l'altro nome come alias.

## Fonti

**Documenti UE e bandi originali**

- [EU Action Plan on Cable Security, JOIN(2025) 9 final, 21 febbraio 2025](https://data.consilium.europa.eu/doc/document/ST-6444-2025-INIT/en/pdf)
- [Call document DIGITAL-ECCC-2027-DEPLOY-CYBER-11, v1.0, 1 settembre 2026](https://cybersecurity-centre.europa.eu/document/download/8e1d6074-95ed-4b23-8bd3-2ca42b096411_en?filename=Call+Document++DEP+11.pdf)
- [Topic REGCABH, Funding & Tenders Portal](https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/opportunities/topic-details/DIGITAL-ECCC-2027-DEPLOY-CYBER-11-REGCABH)
- [Call fiche CEF-DIG-2026 Cable Repair Capacities, pilota Baltico, v1.0, 5 febbraio 2026](https://ec.europa.eu/info/funding-tenders/opportunities/docs/2021-2027/cef/wp-call/2026/call-fiche_cef-dig-2026-cable-repair-capacities-pilot_en.pdf)
- [Call fiche CEF-DIG-2026 Cable Repair Capacities Works, v1.0, 23 giugno 2026](https://ec.europa.eu/info/funding-tenders/opportunities/docs/2021-2027/cef/wp-call/2026/call-fiche_cef-dig-2026-cable-repair-capacities_en.pdf)
- [HaDEA, pagina del bando Med/Atlantico (scadenza 25 novembre 2026)](https://hadea.ec.europa.eu/calls-proposals/emergency-submarine-cables-repair-modules-cef-digital_en)
- [Commissione, IP/26/1429, 23 giugno 2026](https://ec.europa.eu/commission/presscorner/api/files/document/print/en/ip_26_1429/IP_26_1429_EN.pdf)
- [HaDEA, firma del grant pilota, 13 novembre 2026](https://hadea.ec.europa.eu/news/cef-digital-contract-signed-new-emergency-submarine-cable-repair-capacity-project-baltic-sea-2026-11-13_en)
- [Commissione, 9,5 milioni per la riparazione nel Baltico, 16 novembre 2026](https://digital-strategy.ec.europa.eu/en/news/eu95-million-eu-support-fast-emergency-repair-baltic-sea-submarine-cables)
- [Consiglio, WK 15578/2026, presentazione della Commissione, 8 ottobre 2026](https://data.consilium.europa.eu/doc/document/WK-15578-2026-INIT/en/pdf)
- [Expert Group UE, Annex 2 "Mapping, risk assessments, stress tests", ottobre 2025 (mirror)](https://cdn.table.media/assets/europe/submarine_cables_expert_group_mapping_risks_stress_tests_annex_fyjj1zl1m3ncdevktv9egwjld8_120905.pdf)
- [Commissione, 347 milioni e Cable Security Toolbox, 5 febbraio 2026](https://digital-strategy.ec.europa.eu/da/news/commission-increases-submarine-cable-security-eu347-million-investment-and-new-toolbox)

**Beneficiari e operatori**

- [NESA (Huoltovarmuuskeskus), Merikarhu, 17 novembre 2026](https://www.huoltovarmuuskeskus.fi/en/a/finland-sweden-and-estonia-strengthen-submarine-cable-repair-preparedness-in-the-baltic-sea-eu-to-contribute-almost-10-million-euros-in-funding)
- [Cinia, guasto C-Lion1, 18 novembre 2024](https://www.cinia.fi/en/news/a-fault-in-the-cinia-c-lion1-submarine-cable-between-finland-and-germany)
- [Cinia, C-Lion1 ripristinato, 29 novembre 2024](https://www.cinia.fi/en/news/cinias-c-lion1-submarine-cable-has-fully-restored)

**Analisi e stampa specializzata**

- [Centrum Balticum, BSR Policy Briefing 8/2026, 24 novembre 2026](https://centrumbalticum.org/bsr-policy-briefing-8-2026)
- [Submarine Networks, Merikarhu](https://www.submarinenetworks.com/en/nv/insights/eu-awards-%E2%82%AC9-55-million-to-build-rapid-baltic-subsea-cable-repair-capacity)
- [ideal-ist, esito del bando CABLEHUBS 2025 (5 proposte)](https://topictree.ideal-ist.eu/topic/6657)
