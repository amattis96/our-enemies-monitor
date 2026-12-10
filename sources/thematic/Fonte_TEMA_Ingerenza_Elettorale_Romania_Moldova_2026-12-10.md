---
source_id: "T-ELE-001"
source_kind: "thematic_osint"
created_at: "2026-12-10"
research_cutoff: "2026-12-10"
language: "it"
status: "proposed"
schema_version: "1.0"
canonical_data_integrated: false
advances_incremental_osint_cutoff: false
baseline_corpus: ["S02", "S06", "S07"]
case_key: "RO-MD-ELECTION-INTERFERENCE-2024"
---

# Fonte TEMA | Ingerenza elettorale senza misura dei voti: Romania e Moldova 2024

Romania e Moldova, 2024: atti elettorali e giudiziari documentano finanziamenti occulti, promozione inautentica e compravendita di voti; nessuno misura i voti spostati. Livelli: E1 per sentenze e atti, E2 per attribuzioni alla Russia, E5 per gli effetti.

**Our Enemies Monitor | Dossier tematico OSINT | Chiusura delle ricerche: 10 dicembre 2026 (Europe/Rome)**

> **Stato e limiti.** Nuova fonte tematica proposta: non è una conclusione giudiziaria, non è importata in `data/`, non avanza il cutoff OSINT incrementale e non autorizza la pubblicazione di alcun record. Il dossier è stato redatto con Claude (Opus 5.5) il 10 dicembre 2026 e archiviato dalla bozza di lavoro senza modifiche sostanziali; non ha ancora ricevuto la revisione Task C. Fatti, attribuzioni, accuse, inferenze e ipotesi restano distinti secondo le etichette definite nel testo, e ogni conclusione vale nei limiti delle fonti linkate. Cifre e stato dei procedimenti vanno riverificati alla data di un'eventuale ingestione. Non riprodurre integralmente materiali di terzi.

## Sintesi

Senza misurare i voti spostati si possono provare tre cose: la **condotta illecita**, la **violazione dell'integrità del processo** e una **soglia minima di persone coinvolte**. Non si può provare quanti voti siano cambiati né quale sarebbe stato il risultato senza l'ingerenza. In entrambi i casi le autorità hanno agito su questa base: in Romania la Corte costituzionale ha annullato il voto senza quantificare alcun effetto; in Moldova la Corte costituzionale ha convalidato il referendum pur in presenza di corruzione elettorale documentata.

- **Romania 2024.** La prova più solida è finanziaria e regolamentare: candidato con zero spese dichiarate, pagamenti a influencer confermati da TikTok, multa massima dell'autorità elettorale, rinvio a giudizio del finanziatore. L'attribuzione alla Russia della campagna TikTok resta una valutazione d'intelligence e politica, non un accertamento giudiziario.
- **Moldova 2024.** La prova più solida è la compravendita di voti su scala di massa: decine di migliaia di sanzioni e condanne penali individuali che collegano i corruttori al blocco di Ilan Șor. Il canale bancario russo (Promsvyazbank) è sostenuto dagli inquirenti; il ruolo dello Stato russo non risulta accertato in sentenza.
- **Effetto.** Il margine del referendum moldavo (10.564 voti) è molto inferiore al numero di persone che, secondo la polizia, risultano pagate (oltre 80.000). Questo rende l'operazione **potenzialmente decisiva**, non dimostrata come decisiva.

## Metodo

Ogni affermazione porta un'etichetta che indica chi l'ha prodotta e con quale forza. Le etichette non misurano la verità del fatto: misurano il vaglio che ha subito.

| Etichetta | Chi la produce | Valore probatorio |
| --- | --- | --- |
| ACCERTATO | Corte, autorità elettorale o amministrativa con atto adottato | Decisione vincolante; può essere impugnata |
| CONTESTATO | Procura o polizia con accusa formale, rinvio a giudizio, comunicato d'indagine | Ipotesi d'accusa, non ancora vagliata dal giudice |
| VALUTAZIONE | Intelligence, governo, capo di Stato | Non sottoposta a contraddittorio; fonti spesso non verificabili |
| DICHIARATO DA PIATTAFORMA | Rapporti di TikTok, Meta | Autodichiarato, non verificabile dall'esterno |
| IPOTIZZATO | Stime, proiezioni, inferenze di analisti | Da trattare come pista |

**Regola sulle visualizzazioni.** Visualizzazioni, like e follower misurano al massimo l'esposizione potenziale e in questi casi sono anche gonfiati da engagement falso. Nel dossier compaiono solo nella domanda sulla portata, mai come prova di persuasione. Per “persone raggiunte” si privilegiano grandezze transazionali: persone pagate, conti attivati, account rimossi.

## Romania 2024: attività documentate

L'unico atto giudiziario che chiude la questione è l'annullamento: la [Hotărârea CCR n. 32 del 6 dicembre 2024](https://www.g4media.ro/wp-content/uploads/2024/12/Decizia-CCR-anulare-alegeri-prezidentiale.pdf) ha annullato all'unanimità l'intero processo elettorale presidenziale. Tutto il resto è ancora contestato, valutato o dichiarato.

**Accertato dalla Corte costituzionale (CCR)**

- Manipolazione del voto tramite promozione aggressiva di “uno dei candidati” in violazione della legge elettorale, sfruttamento abusivo degli algoritmi delle piattaforme e materiali elettorali privi della marcatura obbligatoria.
- Uso non trasparente di tecnologie digitali e intelligenza artificiale; riduzione proporzionale dell'esposizione degli altri candidati, cioè disparità di chance.
- Bilancio di campagna dichiarato pari a zero, ritenuto incompatibile con la scala della campagna.
- Limiti dell'atto: la Corte si è basata sulle note d'intelligence declassificate di cui ha “preso atto”, non nomina il candidato né alcuno Stato e non stima alcun effetto sul risultato. La [Corte EDU ha dichiarato irricevibile](https://www.echr.coe.int/w/inadmissiblity-decision-concerning-romania-1) il ricorso di Georgescu il 6 marzo 2025, con decisione definitiva.

**Accertato dall'Autorità elettorale permanente (AEP)**

- Georgescu ha dichiarato [zero entrate e zero spese](https://tvrinfo.ro/aep-toti-competitorii-au-depus-rapoartele-de-venituri-si-cheltuieli-electorale-calin-georgescu-zero-venituri-si-cheltuieli/) per entrambi i turni.
- Dopo il controllo, l'AEP gli ha inflitto la [multa massima di 200.000 lei](https://hotnews.ro/?p=2254776), poi pagata. Secondo il vicepresidente dell'AEP, l'autorità [non verifica l'origine dei fondi](https://www.g4media.ro/calin-georgescu-a-platit-amenda-de-200-000-de-lei-data-de-aep-vicepresedintele-aep-nu-verificam-sursa-banilor-anaf-nu-a-fost-sesizat.html).

**Contestato dalla Procura generale**

- Bogdan Peșchir (“bogpr”): arrestato il 21 marzo 2025 per corruzione degli elettori, poi rilasciato; [rinviato a giudizio il 9 ottobre 2026](https://spotmedia.ro/stiri/eveniment/bogdan-peschir-a-fost-trimis-in-judecata-pentru-coruperea-alegatorilor-mecanismul-prin-care-a-influentat-pe-tiktok-voturile-pentru-calin-georgescu) per 874 atti materiali. Secondo l'accusa ha versato 290.225 dollari a influencer tra il 13 ottobre e il 27 novembre 2024, tramite regali TikTok e criptovalute. Processo al Tribunale di Brașov, fase di camera preliminare.
- Călin Georgescu: azione penale avviata il 25 febbraio 2025 per sei reati, tra cui falso continuato nelle dichiarazioni sulle fonti di finanziamento; [rinvio a giudizio di settembre 2025](https://tvrinfo.ro/calin-georgescu-trimis-in-judecata-pentru-complicitate-la-instigare-la-rasturnarea-ordinii-constitutionale/) con Horațiu Potra e altri per complicità in atti contro l'ordine costituzionale. Nessuna condanna risultava al 3 gennaio 2026 ([RFE/RL](https://romania.europalibera.org/amp/ce-fac-la-un-an-de-la-anularea-alegerilor-calin-georgescu-si-ceilalti-acuzati-de-manipularea-votului-in-favoarea-rusiei/33634646.html)); lo stato a dicembre 2026 non è verificato.

**Valutazione d'intelligence (note CSAT declassificate il 4 dicembre 2024)**

- [SRI](https://formiche.net/wp-content/blogs.dir/10051/files/2024/12/Document-CSAT-SRI-I-EN.pdf): rete iniziale di circa 25.000 account TikTok, molto attivi nelle due settimane prima del voto; 797 account creati nel 2016 e riattivati; account che imitavano SRI e Brigata antiterrorismo.
- TikTok avrebbe confermato alle autorità, il 28 novembre 2024, [pagamenti di 381.000 dollari](https://agerpres.ro/2024/12/04/declassified-documents-from-csat-romania---target-of-russian-hybrid-actions-geor-gescu-s-campaign---financed---f--1398576) da “bogpr” ad account pro-Georgescu tra il 24 ottobre e il 24 novembre 2024.
- La campagna #EchilibrusiVerticalitate è definita “identica” a “Frate pentru Frate” condotta dalla Russia in Ucraina.

**Dichiarato dalle piattaforme**

- TikTok ha rimosso diverse reti occulte: 78 account operanti dalla Romania a favore di Georgescu; 12 a favore di Geoană; [4.453 account con 8.841 follower operanti dalla Turchia](https://newsroom.tiktok.com/en-eu/continuing-to-protect-the-integrity-of-tiktok-during-romanian-elections), soprattutto pro-AUR; 21 account pro-PNL e Ciucă; [27.217 account gestiti tramite un fornitore di engagement falso](https://www.romania-insider.com/society/tiktok-report-elections-ro-apr-2025) a favore di AUR e Georgescu.

**Documentato da stampa e analisti, senza atto pubblico**

- Secondo [Snoop, citando una fonte confidenziale](https://hotnews.ro/?p=1866501), l'agenzia fiscale ANAF avrebbe stabilito che #EchilibrusiVerticalitate fu pagata dal PNL tramite Kensington Communication e la piattaforma FameUp. [Kensington nega](https://hotnews.ro/wp-content/uploads/2024/12/Comunicat-Kensington.pdf): il suo brief usava #echilibrusiseriozitate e sarebbe stato dirottato; ha presentato denuncia penale.
- [VIGINUM (febbraio 2025)](https://hotnews.ro/wp-content/uploads/2025/02/20250204_VIGINUM_Rapport-public_Elections_Roumanie_risques_France_ROU.pdf) documenta manipolazione algoritmica e influencer reclutati tramite canali opachi, compresi intermediari legati a un'agenzia di marketing con sede a Kiev, senza attribuirli a uno Stato.
- La Commissione europea ha aperto un [procedimento DSA contro TikTok il 17 dicembre 2024](https://digital-strategy.ec.europa.eu/en/news/commission-opens-formal-proceedings-against-tiktok-election-risks-under-digital-services-act); risultava [ancora aperto a gennaio 2026](https://www.romania-insider.com/european-commission-investigating-tiktok-romania-cancelled-2024-elections), senza constatazioni di violazione.

## Romania 2024: chi attribuisce a chi

Nessun atto giudiziario attribuisce alla Russia la campagna TikTok pro-Georgescu. Gli attori identificati per nome in atti formali sono romeni (Peșchir, Georgescu, Potra); la pista russa poggia su note d'intelligence, dichiarazioni politiche e un procedimento distinto.

| Chi attribuisce | A chi | Atto | Etichetta |
| --- | --- | --- | --- |
| SRI e SIE (note CSAT, 4 dic 2024) | “Attore statale” per modus operandi; [azione ibrida russa aggressiva](https://www.rferl.org/a/romania-russia-election-interference-tiktok/33227010.html) | Note declassificate | VALUTAZIONE |
| Corte costituzionale | Nessuno: “entități statale sau non-statale” come fonte possibile | Hotărârea 32/2024 | ACCERTATO (nessuna attribuzione) |
| Procura generale | Peșchir (pagamenti); Georgescu, Potra e coimputati (ordine costituzionale, finanziamento) | Rinvii a giudizio 2025 e 2026 | CONTESTATO |
| DIICOT (caso “Comandamentul Vlad Țepeș”) | Addetti militari russi come coordinatori di un gruppo paramilitare | Rinvio a giudizio dicembre 2025; procedimento distinto dalla campagna TikTok | CONTESTATO |
| TikTok | Rete di 78 account: operava dalla Romania. Rete di 4.453: dalla Turchia. Rete di 27.217: mandante e luogo “non noti” | Rapporti di trasparenza | DICHIARATO DA PIATTAFORMA |
| VIGINUM | Mandante “sconosciuto” | Rapporto tecnico febbraio 2025 | VALUTAZIONE (Stato terzo) |
| Commissione europea | “Serie indicazioni” di attori stranieri | Apertura di procedimento DSA, senza esito | VALUTAZIONE |
| Presidente Nicușor Dan | Annullamento [non dovuto all'influenza russa](https://www.euronews.ro/articole/nicusor-dan-alegerile-prezidentiale-nu-au-fost-anulate-din-cauza-influentei-ruses) ma a irregolarità finanziarie; influenza russa affermata, [rapporto promesso e non pubblicato](https://www.euronews.ro/articole/nicusor-dan-afirma-ca-au-existat-conexiuni-intre-calin-georgescu-si-rusia-ce-spun) al 3 dic 2026 | Dichiarazioni pubbliche | VALUTAZIONE (politica) |
| Snoop su fonte ANAF | PNL tramite Kensington per #EchilibrusiVerticalitate | Inchiesta giornalistica | IPOTIZZATO |

La distanza tra le colonne è il dato principale. Il finanziamento occulto interno è contestato in sede penale; l'origine straniera dell'operazione è affermata da intelligence e politica. Il caso Kensington mostra inoltre che almeno una delle campagne citate dalle note CSAT avrebbe avuto un committente romeno, se la ricostruzione di Snoop venisse confermata.

## Romania 2024: persone raggiunte

Il numero di elettori romeni distinti raggiunti dalla campagna non è noto: nessuna piattaforma ha pubblicato la copertura unica per Paese. Sono noti solo i soggetti pagati o mobilitati e alcuni account; le metriche di visualizzazione sono contaminate da engagement falso.

| Grandezza | Valore | Fonte | Etichetta |
| --- | --- | --- | --- |
| Persone pagate da Peșchir (richiesta d'arresto, marzo 2025) | 265 destinatari | [Europa Liberă](https://romania.europalibera.org/amp/bogdan-peschir-calin-georgescu-arestat/33362090.html) | CONTESTATO |
| Importo versato a influencer (rinvio a giudizio) | 290.225 USD, 13 ott–27 nov 2024 | [Spotmedia](https://spotmedia.ro/stiri/eveniment/bogdan-peschir-a-fost-trimis-in-judecata-pentru-coruperea-alegatorilor-mecanismul-prin-care-a-influentat-pe-tiktok-voturile-pentru-calin-georgescu) | CONTESTATO |
| Influencer attivati | circa 130 (FameUp, campagna #EchilibrusiVerticalitate); oltre 100 con più di 8 milioni di follower complessivi secondo VIGINUM | [Spotmedia](https://spotmedia.ro/stiri/politica/bolojan-explica-deturnarea-campaniei-platite-pe-tiktok-banii-pnl-nu-au-fost-folositi-ca-sa-l-promoveze-pe-calin-georgescu); [VIGINUM](https://hotnews.ro/wp-content/uploads/2025/02/20250204_VIGINUM_Rapport-public_Elections_Roumanie_risques_France_ROU.pdf) | VALUTAZIONE |
| Account coordinati (intelligence) | circa 25.000, di cui 797 creati nel 2016 | Nota SRI | VALUTAZIONE |
| Account rimossi (rete “fake engagement”) | 27.217, seguiti da oltre 70.000 account alla rimozione | [TVP World su rapporto TikTok](https://tvpworld.com/85951862/tiktok-says-romanias-presidential-election-manipulated-by-27000-fake-accounts) | DICHIARATO DA PIATTAFORMA |
| Rete dalla Turchia | 4.453 account, 8.841 follower | TikTok | DICHIARATO DA PIATTAFORMA |
| Engagement falso rimosso o bloccato in Romania, set–dic 2024 | almeno 63,8 milioni di like falsi e 31,1 milioni di richieste di follow | [VSquare su rapporti TikTok](https://vsquare.org/?p=7420) | DICHIARATO DA PIATTAFORMA |

**Solo esposizione, non persuasione.** L'hashtag #calingeorgescu ha superato 73,2 milioni di visualizzazioni in sette giorni e il profilo del candidato ha triplicato follower e visualizzazioni tra il 10 e il 24 novembre (VIGINUM, su dati EDMO ed Exolyt). Alla luce dei milioni di like falsi rimossi, queste cifre sono un limite superiore inquinato, non un conteggio di persone.

## Romania 2024: effetto sul voto

Nessuna autorità ha stimato quanti voti abbia spostato la campagna; la Corte ha annullato per vizio del processo, non per effetto misurato. Si può dire che l'integrità e la parità di chance sono state compromesse; non si può dire che Georgescu sia arrivato primo per effetto della manipolazione.

**Il risultato.** Primo turno del 24 novembre 2024: Georgescu 2.120.404 voti (22,94%), Lasconi 1.772.503 (19,18%), Ciolacu 1.769.761 (19,15%) secondo i [dati BEC](https://romania.europalibera.org/a/alegeri-prezidentiale-liveblog/33213373/lbl1lbi395985.html). Il secondo posto si è deciso per circa 2.700 voti; il vantaggio di Georgescu sul terzo era di circa 350.000.

**Cosa si può affermare**

- Il voto è stato espresso in un ambiente informativo alterato da promozione non dichiarata e finanziamento non dichiarato: lo stabilisce la CCR (ACCERTATO).
- La crescita online di Georgescu coincide nel tempo con l'attivazione delle reti (VALUTAZIONE SRI, VIGINUM). Coincidenza temporale, non nesso causale.

**Cosa non si può affermare**

- Quanti elettori abbiano cambiato scelta. VIGINUM stesso scrive che la sovrarappresentazione digitale di un candidato non basta a spiegare un voto a suo favore.
- Che senza la campagna Georgescu non sarebbe andato al ballottaggio: per escluderlo servirebbero dati individuali di esposizione e scelta che nessuno ha pubblicato.
- Che l'effetto sia attribuibile a uno Stato estero, dato che l'attribuzione stessa non è accertata.

**Contesto da non ignorare.** La [Presidenza ha ammesso](https://www.puterea.ro/?p=587508), rispondendo a un rapporto parlamentare promosso da AUR e secondo la sintesi di Puterea, che al momento della decisione le prove non erano complete e la legislazione presentava lacune. Secondo il Guardian, ripreso da [Factrail](https://factrail.ai/articles/romania-2024-election-annulment-evidence-december-2026), la quota di romeni che ritiene ingiustificato l'annullamento sarebbe passata dal 48% al 54% tra gennaio 2025 e dicembre 2026 (dato da verificare sulla fonte primaria).

## Moldova 2024: attività documentate

Il nucleo documentato è una compravendita di voti offline contro il referendum UE e a favore di candidati filorussi, pagata tramite carte della banca russa Promsvyazbank (PSB). A differenza della Romania, esistono sentenze penali e decine di migliaia di sanzioni individuali, anche se gran parte dei ricorsi è pendente.

**Accertato da giudici e autorità**

- La Corte costituzionale ha [convalidato il referendum il 31 ottobre 2024](https://romania.europalibera.org/a/r-moldova-referendumul-validat-aderarea-la-ue-a-devenit-oficial-obiectiv-strategic-/33182248.html). Il rapporto della CEC citava 15 cause penali del Centro anticorruzione (CNA) per corruzione attiva a favore del "No" e oltre 800 casi di corruzione passiva documentati dalla polizia. La Corte ha respinto il ricorso dei comunisti perché privo di sentenze definitive a sostegno.
- Condanne penali individuali per corruzione elettorale (art. 181/1 c.p.) nei tribunali distrettuali: le sentenze pubblicate descrivono pagamenti, ad esempio [2.000 lei a un'elettrice](https://jun.instante.justice.md/ro/pigd_integration/pdf/ZDZiMThlNTktMGY2Ni00YThjLWJlYTQtZmExYzc2YWI1YzJl), per conto del blocco "Victorie", la cui registrazione era stata rifiutata dalla CEC.
- Ad aprile 2026 un tribunale del nord ha [condannato cinque attivisti](https://radiomoldova.md/p/75016) a multe tra 2.300 e 2.550 euro per pacchi di miele, tè e dolci distribuiti il 19 settembre 2024 a Dondușeni in cambio del "No". Il carattere definitivo non è indicato.
- Sanzioni amministrative: oltre 30.000 verbali di contravvenzione emessi tra aprile e il 12 settembre 2025 per condotte del 2024, con multe da 25.000 a 37.500 lei. Oltre 15.000 sono stati impugnati e i tribunali sono divisi: a Bălți 1.457 confermati e 347 annullati, a Cimișlia 292 annullati e 90 confermati ([Radio Moldova, ottobre 2025](https://radiomoldova.md/p/60550)). Alcuni annullamenti dipendono dall'applicazione retroattiva della norma, in vigore dal 15 agosto 2024.

**Contestato da polizia e procura**

- [3 ottobre 2024](https://www.globalsecurity.org/military/library/news/2024/10/mil-241003-rferl06.htm): oltre 15 milioni di dollari in un solo mese verso più di 130.000 cittadini, tramite conti PSB; 25 perquisizioni.
- [26 ottobre 2024](https://politia.md/ro/print/pdf/node/1519): oltre 39 milioni di dollari tra settembre e ottobre; rete di 130 leader territoriali, 1.927 referenti di seggio, oltre 50.000 attivisti reclutatori e oltre 80.000 persone pagate tra 800 e 1.500 lei.
- ODIHR riporta anche un video del 29 settembre in cui Șor offriva 500 lei per registrarsi tramite un bot Telegram.

**Osservato dall'OSCE/ODIHR** ([rapporto finale, 14 marzo 2025](https://cdn.osce.org/sites/default/files/f/documents/3/9/587451.pdf))

- Primo turno: la polizia ha registrato 146 casi elettorali, di cui 9 di compravendita di voti e 11 di trasporto organizzato di elettori. Ballottaggio: 225 casi, di cui 26 di compravendita e 24 di trasporto.
- Dopo il voto il CNA ha documentato 32 persone; le multe per corruzione passiva hanno raggiunto 7 milioni di lei al 22 novembre. La Corte costituzionale ha rilevato 74 persone sotto indagine.
- La CEC ha dichiarato che la segnalazione di polizia sul finanziamento illecito non conteneva nomi né prove.

**Dichiarato dalle piattaforme**

- Il 10 ottobre Telegram ha bloccato l'account di Șor e di alcuni associati su richiesta degli inquirenti; l'11 ottobre [Meta ha rimosso una rete](https://about.fb.com/news/2024/10/taking-action-against-coordinated-inauthentic-behavior-in-moldova/) di 7 account Facebook, 23 pagine, 1 gruppo e 20 account Instagram, operante dalla Transnistria, con circa 4.000 dollari di pubblicità.

## Moldova 2024: chi attribuisce a chi

Il collegamento tra corruttori locali e rete di Ilan Șor è accertato in sentenze individuali; il passaggio successivo, dal canale bancario russo allo Stato russo come mandante, resta un'accusa di polizia e una valutazione politica.

| Chi attribuisce | A chi | Atto | Etichetta |
| --- | --- | --- | --- |
| Tribunali distrettuali | Singoli attivisti del blocco “Victorie” o di un blocco affiliato a Șor | Sentenze di condanna per corruzione elettorale | ACCERTATO (casi singoli) |
| Polizia e Procura anticorruzione | “Organizzazione criminale Șor”; fondi via PSB, banca russa sotto sanzioni | Comunicati del 3 e 26 ottobre 2024, perquisizioni | CONTESTATO |
| Capo della polizia Cernăuțeanu | Russia, che mirerebbe a corrompere e destabilizzare; [PSB descritta come legata al Ministero della Difesa russo](https://www.bnnbloomberg.ca/business/politics/2024/10/03/moldova-says-russia-channeling-millions-to-thwart-eu-path/) | Dichiarazioni in conferenza stampa | CONTESTATO |
| OSCE/ODIHR | Non attribuisce: riferisce che autorità e interlocutori attribuiscono l'ingerenza soprattutto alla Russia e a forze filorusse | Rapporto finale | Riporta, non accerta |
| Meta | Individui di Russia e Moldova operanti dalla Transnistria, incluso un servizio di engagement falso; nessun legame dichiarato con Șor | Rapporto CIB | DICHIARATO DA PIATTAFORMA |
| UE (Borrell) | [Interferenza russa “senza precedenti”](https://www.ksat.com/news/world/2024/11/04/moldovas-diaspora-tipped-the-scales-in-a-pivotal-election-critics-question-the-votes-validity/), compravendita di voti inclusa | Dichiarazione | VALUTAZIONE (politica) |
| CEC | Segnalazione di polizia senza nomi né prove sul finanziamento illecito | Risposta ufficiale riportata da ODIHR | Rilievo critico |
| Șor | [“Tutti i pagamenti sono legali”](https://www.themoscowtimes.com/2024/10/18/moldova-uncovers-unprecedented-pro-russia-vote-rigging) | Post su Telegram | Smentita dell'interessato |

Contesto rilevante per l'attribuzione: Șor è stato condannato in contumacia ad aprile 2023 a 15 anni per frode bancaria e riciclaggio, e il suo partito è stato dichiarato incostituzionale a giugno 2023 (ODIHR). Il blocco “Victorie–Pobeda” è stato [fondato a Mosca il 21 aprile 2024](https://pace.coe.int/files/33928/html) (APCE). Questi fatti rendono plausibile la regia dall'estero ma non provano un ordine dello Stato russo.

## Moldova 2024: persone raggiunte

In Moldova la portata si misura in persone pagate, non in visualizzazioni: una grandezza più solida, perché lascia una traccia bancaria. La stima scende di un ordine di grandezza passando dalle dichiarazioni di polizia alle sanzioni effettivamente inflitte.

| Grandezza | Valore | Fonte | Etichetta |
| --- | --- | --- | --- |
| Destinatari di bonifici PSB (settembre 2024) | oltre 130.000 | Polizia, 3 ottobre 2024 | CONTESTATO |
| Persone pagate per seguire istruzioni di voto | oltre 80.000 | Polizia, 26 ottobre 2024; ripreso da ODIHR | CONTESTATO |
| Struttura della rete | 130 leader, 1.927 referenti di seggio, oltre 50.000 attivisti | Polizia, 26 ottobre 2024 | CONTESTATO |
| Coinvolti stimati in prospettiva | oltre 300.000 | Polizia, 26 ottobre 2024 | IPOTIZZATO |
| Persone sanzionate per corruzione passiva (2024) | oltre 30.000 verbali; oltre 18 milioni di lei incassati | Polizia, settembre 2025 | ACCERTATO in via amministrativa, molti ricorsi pendenti |
| Casi passivi documentati prima della convalida del referendum | oltre 800 | Rapporto CEC alla Corte costituzionale | ACCERTATO come segnalazione |
| Rete Meta rimossa | circa 4.200 follower delle pagine; circa 335.000 follower Instagram, in gran parte fuori dalla Moldova | Meta | DICHIARATO DA PIATTAFORMA |

I follower Instagram della rete Meta, essendo per lo più esteri, indicano engagement gonfiato e non pubblico moldavo raggiunto: Meta stessa li legge così.

## Moldova 2024: effetto sul voto

L'operazione aveva una scala sufficiente a ribaltare il referendum, ma non lo ha ribaltato: il "Sì" ha vinto. Si può dire che la compravendita di voti ha probabilmente compresso il margine del "Sì"; non si può dire di quanto.

**I risultati** (allegato del [rapporto ODIHR](https://cdn.osce.org/sites/default/files/f/documents/3/9/587451.pdf))

- Referendum del 20 ottobre: "Sì" 749.719, "No" 739.155, cioè 50,35% e un margine di 10.564 voti.
- Ballottaggio del 3 novembre: Sandu 930.139 (55,35%), Stoianoglo 750.430. Sul solo territorio nazionale Stoianoglo ha ottenuto il 51,19% ([European Pravda](https://www.pravda.com.ua/eng/news/2024/11/4/7482803/): 692.533 contro 660.226); la diaspora ha deciso il risultato.

**Cosa si può affermare**

- Le persone pagate secondo la polizia (oltre 80.000) sono circa otto volte il margine del referendum. L'operazione era quindi potenzialmente decisiva.
- La direzione dell'incentivo è documentata in sentenza: voto "No" e candidati indicati dalla rete.
- ODIHR conclude che l'ingerenza straniera e la disinformazione hanno intaccato l'integrità del processo, che pure era ben gestito.

**Cosa non si può affermare**

- Quanti pagati abbiano votato come indicato: il voto è segreto. Una sentenza descrive la raccolta di foto delle carte d'identità degli elettori reclutati; nessuna fonte pubblica mostra come la rete potesse verificare la scheda.
- Quanti avrebbero votato "No" comunque: se il reclutamento avveniva tra simpatizzanti di un blocco già contrario all'UE, parte dei pagamenti remunerava voti già acquisiti. Nessun dato pubblico separa le due quote.
- Se il pagamento abbia aumentato l'affluenza o spostato preferenze: le due cose producono effetti diversi sul margine e non sono separabili con i dati pubblici.
- Che Stoianoglo abbia vinto in patria grazie alla compravendita: è una tesi possibile, non dimostrata.

## Cosa si può provare senza misurare i voti

I due casi mostrano che la prova dell'ingerenza non passa dal conteggio dei voti ma da cinque livelli distinti, ciascuno con uno standard proprio. Il rimedio adottato non dipende dall'effetto misurato: la Romania ha annullato con un'attribuzione più debole, la Moldova ha convalidato con una compravendita di voti meglio documentata.

| Livello di prova | Standard richiesto | Romania 2024 | Moldova 2024 |
| --- | --- | --- | --- |
| 1. Condotta illecita | Basta l'atto: corruzione elettorale e finanziamento non dichiarato non richiedono un effetto | Contestata in sede penale (Peșchir, Georgescu); sanzione AEP inflitta | Accertata in sentenze individuali e oltre 30.000 sanzioni |
| 2. Integrità del processo | Vizio della libera formazione del voto o della parità di chance | Accertata dalla CCR, che ha annullato | Rilevata da ODIHR; la Corte costituzionale ha comunque convalidato |
| 3. Scala minima | Grandezze transazionali, non visualizzazioni | Centinaia di destinatari pagati, decine di migliaia di account | Oltre 80.000 persone pagate secondo la polizia |
| 4. Attribuzione | Catena dal mandante all'esecutore | Esecutori romeni contestati; Stato estero solo in valutazioni | Rete Șor accertata nei singoli casi; Stato russo solo in accuse e valutazioni |
| 5. Effetto sul risultato | Controfattuale individuale | Non stimato da nessuno | Scala superiore al margine, effetto non stimato |

Tre lezioni operative per OEM:

1. **Il margine è l'unico ponte quantitativo legittimo.** Confrontare la scala documentata dell'operazione con il margine di vittoria dice se l'ingerenza era potenzialmente decisiva, non se lo è stata.
2. **La traccia transazionale batte quella informativa.** Un bonifico PSB o un regalo TikTok identifica una persona e un incentivo; una visualizzazione non identifica nessuno.
3. **Attribuzione ed effetto vanno separati.** In Romania la condotta interna è più provata della regia estera; in Moldova la regia della rete Șor è più provata del ruolo dello Stato russo.

## Tabella delle conclusioni

Otto conclusioni, una per domanda e per caso, con la prova più forte e il limite che pesa di più.

| Caso e domanda | Conclusione | Etichetta | Prova più forte | Limite che conta di più |
| --- | --- | --- | --- | --- |
| Romania · Attività | Promozione coordinata e finanziata non dichiarata a favore di Georgescu | ACCERTATO (CCR) e CONTESTATO (penale) | Zero spese dichiarate all'AEP contro i pagamenti a influencer confermati da TikTok; multa AEP di 200.000 lei | La CCR ha deciso su note d'intelligence senza contraddittorio; nessuna condanna penale |
| Romania · Attribuzione | Esecutori romeni identificati; regia russa non accertata in sede giudiziaria | CONTESTATO e VALUTAZIONE | Rinvio a giudizio di Peșchir (874 atti, 290.225 USD) | Rete da 27.217 account con mandante “non noto” per TikTok; la CCR non nomina alcuno Stato |
| Romania · Persone raggiunte | Centinaia di pagati, decine di migliaia di account; elettori raggiunti ignoti | CONTESTATO e DICHIARATO DA PIATTAFORMA | 265 destinatari di pagamenti (richiesta d'arresto) | Nessun dato di copertura unica; metriche gonfiate da decine di milioni di interazioni false |
| Romania · Effetto | Integrità e parità di chance compromesse; voti spostati non stimabili | ACCERTATO (integrità) | Hotărârea 32/2024 della CCR | Nessuna stima d'effetto; VIGINUM esclude che la visibilità online basti a spiegare il voto |
| Moldova · Attività | Compravendita di voti di massa contro il referendum UE e a favore di candidati filorussi | ACCERTATO (casi singoli) e CONTESTATO (scala) | Condanne penali individuali e oltre 30.000 sanzioni | Molte sanzioni annullate o pendenti; problemi di retroattività della norma |
| Moldova · Attribuzione | Rete Șor e blocco “Victorie”; canale bancario PSB; Stato russo non accertato | ACCERTATO (rete, casi singoli) e CONTESTATO (Russia) | Sentenze che collegano i corruttori al blocco di Șor | La CEC ha rilevato che la segnalazione sul finanziamento non conteneva nomi né prove |
| Moldova · Persone raggiunte | Decine di migliaia di pagati, ordine di grandezza 80.000–130.000 secondo la polizia | CONTESTATO | Oltre 30.000 persone sanzionate per corruzione passiva | Le cifre di polizia non sono state verificate da terzi; quella di 300.000 è una proiezione |
| Moldova · Effetto | Potenzialmente decisiva sul referendum, non decisiva nei fatti; margine compresso ma non misurato | IPOTIZZATO | Margine di 10.564 voti contro oltre 80.000 pagati | Voto segreto: impossibile sapere quanti pagati abbiano obbedito o avrebbero votato "No" comunque |

## Lacune e piste per OEM

Le lacune che cambierebbero le conclusioni sono quattro; le correzioni suggerite al corpus esistente sono due.

**Domande aperte**

- Il rapporto presidenziale romeno sull'influenza russa, promesso dal 2025, verrà pubblicato con prove documentali? Il presidente cita un rapporto della Procura generale su “compagnie russe” dietro l'operazione, non reso pubblico.
- Il controllo ANAF sul PNL e Kensington esiste come atto, e con quali conclusioni?
- Esito dei processi Peșchir (Brașov) e Georgescu–Potra (Corte d'appello di Bucarest), e del procedimento DSA contro TikTok.
- In Moldova: quante sanzioni del 2024 sono rimaste definitive dopo i ricorsi, e esiste una sentenza che tracci i fondi PSB fino a un mandante statale?

**Correzioni suggerite al corpus (nessuna modifica fatta su GitHub)**

- Record `TL-0067` e Fonte\_02: oltre alla rete di 78 account operante dalla Romania, registrare la rete di 27.217 account con mandante dichiarato “non noto” da TikTok e la pista PNL–Kensington, etichettata come IPOTIZZATO.
- Aggiungere un evento Moldova 2024 distinto da quello 2025, con le grandezze transazionali di questo dossier e il margine referendario di 10.564 voti come campo confrontabile.

## Fonti

**Atti di autorità elettorali e giudiziarie**

- [Corte costituzionale della Romania, Hotărârea n. 32 del 6 dicembre 2024](https://www.g4media.ro/wp-content/uploads/2024/12/Decizia-CCR-anulare-alegeri-prezidentiale.pdf)
- [Corte EDU, Călin Georgescu c. Romania, irricevibilità, 6 marzo 2025](https://www.echr.coe.int/w/inadmissiblity-decision-concerning-romania-1)
- [AEP: rapporti di entrate e spese, dicembre 2024 (TVR Info)](https://tvrinfo.ro/aep-toti-competitorii-au-depus-rapoartele-de-venituri-si-cheltuieli-electorale-calin-georgescu-zero-venituri-si-cheltuieli/)
- [AEP: multa di 200.000 lei a Georgescu (HotNews)](https://hotnews.ro/?p=2254776)
- [Procura generale: rinvio a giudizio di Peșchir, ottobre 2026 (Spotmedia)](https://spotmedia.ro/stiri/eveniment/bogdan-peschir-a-fost-trimis-in-judecata-pentru-coruperea-alegatorilor-mecanismul-prin-care-a-influentat-pe-tiktok-voturile-pentru-calin-georgescu)
- [Procura generale: rinvio a giudizio Georgescu–Potra, settembre 2025 (TVR Info)](https://tvrinfo.ro/calin-georgescu-trimis-in-judecata-pentru-complicitate-la-instigare-la-rasturnarea-ordinii-constitutionale/)
- [Stato dei procedimenti romeni a gennaio 2026 (Europa Liberă)](https://romania.europalibera.org/amp/ce-fac-la-un-an-de-la-anularea-alegerilor-calin-georgescu-si-ceilalti-acuzati-de-manipularea-votului-in-favoarea-rusiei/33634646.html)
- [Polizia moldava, comunicato del 26 ottobre 2024](https://politia.md/ro/print/pdf/node/1519)
- [Corte costituzionale moldava, convalida del referendum (Europa Liberă)](https://romania.europalibera.org/a/r-moldova-referendumul-validat-aderarea-la-ue-a-devenit-oficial-obiectiv-strategic-/33182248.html)
- [Sentenza per corruzione elettorale, portale instante.justice.md](https://jun.instante.justice.md/ro/pigd_integration/pdf/ZDZiMThlNTktMGY2Ni00YThjLWJlYTQtZmExYzc2YWI1YzJl)
- [Condanna di cinque attivisti, aprile 2026 (Radio Moldova)](https://radiomoldova.md/p/75016)
- [Sanzioni per vendita del voto e ricorsi, ottobre 2025 (Radio Moldova)](https://radiomoldova.md/p/60550)

**OSCE/ODIHR e organismi internazionali**

- [ODIHR, Moldova, rapporto finale presidenziali e referendum 2024 (14 marzo 2025)](https://cdn.osce.org/sites/default/files/f/documents/3/9/587451.pdf)
- [ODIHR, Romania, rapporto finale presidenziali ripetute 2025](https://odihr.osce.org/sites/default/files/documents/official_documents/2026/06/ROM%20Repeat%20Presidential%202025_FR_28.10.2025.pdf)
- [APCE, osservazione Moldova 2024](https://pace.coe.int/files/33928/html)
- [Commissione europea, procedimento DSA contro TikTok (17 dicembre 2024)](https://digital-strategy.ec.europa.eu/en/news/commission-opens-formal-proceedings-against-tiktok-election-risks-under-digital-services-act)

**Intelligence e agenzie statali**

- [Nota SRI declassificata, traduzione inglese](https://formiche.net/wp-content/blogs.dir/10051/files/2024/12/Document-CSAT-SRI-I-EN.pdf)
- [Documenti CSAT (Agerpres)](https://agerpres.ro/2024/12/04/declassified-documents-from-csat-romania---target-of-russian-hybrid-actions-geor-gescu-s-campaign---financed---f--1398576)
- [VIGINUM, Manipolazione degli algoritmi e strumentalizzazione degli influencer, febbraio 2025](https://hotnews.ro/wp-content/uploads/2025/02/20250204_VIGINUM_Rapport-public_Elections_Roumanie_risques_France_ROU.pdf)

**Piattaforme**

- [TikTok, integrità durante le elezioni romene](https://newsroom.tiktok.com/en-eu/continuing-to-protect-the-integrity-of-tiktok-during-romanian-elections)
- [TikTok, rapporto semestrale H2 2024 (Romania Insider)](https://www.romania-insider.com/society/tiktok-report-elections-ro-apr-2025)
- [Meta, comportamento inautentico coordinato in Moldova (ottobre 2024)](https://about.fb.com/news/2024/10/taking-action-against-coordinated-inauthentic-behavior-in-moldova/)

**Stampa e analisi**

- [HotNews su Snoop: ANAF, PNL e #EchilibrusiVerticalitate](https://hotnews.ro/?p=1866501) e [comunicato Kensington](https://hotnews.ro/wp-content/uploads/2024/12/Comunicat-Kensington.pdf)
- [RFE/RL: piano di compravendita da 39 milioni di dollari](https://www.rferl.org/a/moldova-police-accuse-shor-russia-oligarch-39m-vote-buying/33172951.html)
- [Euronews Romania: dichiarazioni di Nicușor Dan, dicembre 2026](https://www.euronews.ro/articole/nicusor-dan-afirma-ca-au-existat-conexiuni-intre-calin-georgescu-si-rusia-ce-spun)
- [Puterea: replica della Presidenza al rapporto AUR](https://www.puterea.ro/?p=587508)
- Corpus OEM: Fonte\_02 (DS-02), Fonte\_06 (TL-0067, TL-0068), Fonte\_07 (Rete B Moldova)
